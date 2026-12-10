using System.Net;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Umbraco.Cms.Api.Management.Security;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Security;
using Umbraco.Extensions;

namespace UmbracoHeadless.IdentityHubLogin;

/// <summary>
/// Adds "Identity Hub" as an external login provider for the Umbraco Backoffice (OpenID Connect,
/// authorization code + PKCE, confidential client). The button on the login screen comes from
/// App_Plugins/IdentityHubLogin/umbraco-package.json. Umbraco's own login stays available.
///
/// Flow: /umbraco → "Sign in with Identity Hub" → Identity Hub login page → back to
/// /signin-oidc-identityhub → claims normalized → Umbraco user created/updated and linked
/// (<see cref="IdentityHubUserProvisioner"/>) → Umbraco signs the user in.
/// </summary>
public sealed class IdentityHubLoginComposer : IComposer
{
    public const string SchemeName = "IdentityHub";
    public const string CallbackPath = "/signin-oidc-identityhub";

    /// <summary>The scheme Umbraco registers ("Umbraco.IdentityHub"); also the stored login provider name.</summary>
    public static readonly string ProviderName = BackOfficeAuthenticationBuilder.SchemeForBackOffice(SchemeName)!;

    public void Compose(IUmbracoBuilder builder)
    {
        var section = builder.Config.GetSection(IdentityHubOptions.SectionName);
        var settings = section.Get<IdentityHubOptions>();
        builder.Services.Configure<IdentityHubOptions>(section);

        if (settings is null || string.IsNullOrWhiteSpace(settings.Authority))
            return;

        builder.Services.AddScoped<IdentityHubUserProvisioner>();
        builder.AddNotificationAsyncHandler<UserLogoutSuccessNotification, IdentityHubLogoutHandler>();

        // Users are linked by IdentityHubUserProvisioner, so Umbraco must not auto-link or let local
        // users link themselves to an Identity Hub account.
        builder.Services.Configure<BackOfficeExternalLoginProviderOptions>(ProviderName, options =>
        {
            options.DenyLocalLogin = false;
            options.AutoLinkOptions = new ExternalSignInAutoLinkOptions(
                autoLinkExternalAccount: false,
                defaultUserGroups: [],
                defaultCulture: null,
                allowManualLinking: false)
            {
                OnExternalLogin = (user, _) => user.IsApproved && !user.IsLockedOut
            };
        });

        var claimNames = settings.Claims;
        builder.AddBackOfficeExternalLogins(logins => logins.AddBackOfficeLogin(backOffice =>
            backOffice.AddOpenIdConnect(ProviderName, "Identity Hub", options =>
            {
                options.Authority = settings.Authority;
                options.ClientId = settings.ClientId;
                options.ClientSecret = settings.ClientSecret;
                options.CallbackPath = CallbackPath;
                options.ResponseType = OpenIdConnectResponseType.Code;
                options.ResponseMode = OpenIdConnectResponseMode.Query;
                options.UsePkce = true;

                options.Scope.Clear();
                foreach (var scope in settings.Scopes)
                    options.Scope.Add(scope);

                options.GetClaimsFromUserInfoEndpoint = true;
                options.SaveTokens = true; // keeps the id_token for logout at Identity Hub
                options.MapInboundClaims = false;
                options.TokenValidationParameters.NameClaimType = claimNames.Name;
                options.TokenValidationParameters.RoleClaimType = claimNames.Role;

                options.ClaimActions.MapUniqueJsonKey(claimNames.UserId, claimNames.UserId);
                options.ClaimActions.MapUniqueJsonKey(claimNames.Email, claimNames.Email);
                options.ClaimActions.MapUniqueJsonKey(claimNames.Name, claimNames.Name);
                options.ClaimActions.MapJsonKey(claimNames.Role, claimNames.Role);

                options.CorrelationCookie.SameSite = SameSiteMode.Lax;
                options.NonceCookie.SameSite = SameSiteMode.Lax;

                options.Events.OnTicketReceived = context => NormalizeAndProvisionAsync(context, claimNames);
                options.Events.OnRemoteFailure = RestartStaleSignIn;
            })));
    }

    // A callback that can't be matched to the sign-in that started it (page refreshed or reopened
    // from history, correlation cookie expired, or the callback URL opened directly) would be a 500.
    // Send the browser back to /umbraco to start a fresh sign-in instead.
    private static readonly string[] StaleSignInFailures =
    [
        "Correlation failed.",
        "OpenIdConnectAuthenticationHandler: message.State is null or empty.",
        "Unable to unprotect the message.State."
    ];

    private static Task RestartStaleSignIn(RemoteFailureContext context)
    {
        if (!StaleSignInFailures.Contains(context.Failure?.Message))
            return Task.CompletedTask;

        context.HttpContext.RequestServices.GetRequiredService<ILogger<IdentityHubLoginComposer>>()
            .LogWarning("Identity Hub sign-in callback could not be matched ({Reason}); restarting at /umbraco", context.Failure!.Message);
        context.Response.Redirect($"{context.Request.PathBase}/umbraco");
        context.HandleResponse();
        return Task.CompletedTask;
    }

    // Umbraco reads the user from standard ClaimTypes, so the Identity Hub claims are mapped onto
    // them, and the Umbraco user is created/updated before Umbraco looks it up by its login.
    private static async Task NormalizeAndProvisionAsync(TicketReceivedContext context, IdentityHubOptions.ClaimNames claimNames)
    {
        var claims = context.Principal?.Claims.ToList() ?? [];
        string? First(string type) => claims.FirstOrDefault(x => x.Type == type)?.Value;

        var normalized = claims
            .Where(x => x.Type is not (ClaimTypes.NameIdentifier or ClaimTypes.Email or ClaimTypes.Name or ClaimTypes.Role))
            .ToList();
        if (Guid.TryParse(First(claimNames.UserId), out var userKey))
            normalized.Add(new Claim(ClaimTypes.NameIdentifier, userKey.ToString()));
        if (First(claimNames.Email) is { Length: > 0 } email)
            normalized.Add(new Claim(ClaimTypes.Email, email));
        if (First(claimNames.Name) is { Length: > 0 } name)
            normalized.Add(new Claim(ClaimTypes.Name, name));
        foreach (var role in claims.Where(x => x.Type == claimNames.Role).Select(x => x.Value).Distinct(StringComparer.OrdinalIgnoreCase))
            normalized.Add(new Claim(ClaimTypes.Role, role));

        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            normalized, context.Principal?.Identity?.AuthenticationType, ClaimTypes.Name, ClaimTypes.Role));

        var profile = IdentityHubProfile.FromPrincipal(principal);
        if (profile is null)
        {
            var received = string.Join(", ", claims.Select(x => x.Type).Distinct());
            context.Fail($"Identity Hub sent no valid '{claimNames.UserId}' (GUID) or '{claimNames.Email}' claim. Received: {received}");
            return;
        }

        var result = await context.HttpContext.RequestServices.GetRequiredService<IdentityHubUserProvisioner>().EnsureUserAsync(profile);
        if (result.DeniedMessage is not null)
        {
            await WriteAccessDeniedAsync(context, result.DeniedMessage);
            return;
        }

        if (result.Error is not null)
        {
            context.Fail(result.Error);
            return;
        }

        context.Principal = principal;
    }

    // A simple page instead of an error: explains why, and offers to sign out of Identity Hub so
    // another account can be used.
    private static async Task WriteAccessDeniedAsync(TicketReceivedContext context, string message)
    {
        context.HandleResponse();

        var idToken = context.Properties?.GetTokenValue(OpenIdConnectParameterNames.IdToken);
        var hub = context.HttpContext.RequestServices.GetRequiredService<IOptions<IdentityHubOptions>>().Value;
        var signOutUrl = idToken is null
            ? null
            : await IdentityHubSignOut.BuildEndSessionUrlAsync((OpenIdConnectOptions)context.Options, hub, idToken, context.HttpContext.RequestAborted);

        var link = signOutUrl is null
            ? "<a href=\"/umbraco\">Back to the login page</a>"
            : $"<a href=\"{WebUtility.HtmlEncode(signOutUrl)}\">Sign out of Identity Hub and use another account</a>";

        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        context.Response.ContentType = "text/html; charset=utf-8";
        await context.Response.WriteAsync(
            "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>Access denied</title></head>" +
            "<body style=\"font-family:sans-serif;max-width:40rem;margin:4rem auto\">" +
            $"<h1>No access to the Umbraco Backoffice</h1><p>{WebUtility.HtmlEncode(message)}</p><p>{link}</p></body></html>");
    }
}
