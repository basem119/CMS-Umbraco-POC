using System.Globalization;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;

namespace UmbracoHeadless.IdentityHubLogin;

/// <summary>
/// On Backoffice logout of a user who signed in through Identity Hub, also ends the Identity Hub
/// session: Umbraco redirects to Identity Hub's end-session endpoint (with the saved id_token as hint),
/// which then returns to <see cref="IdentityHubOptions.PostLogoutRedirectUri"/>.
/// Users who signed in with Umbraco's own login are only signed out locally, as before.
/// </summary>
public sealed class IdentityHubLogoutHandler(
    IUserService userService,
    IExternalLoginWithKeyService externalLoginService,
    IOptionsMonitor<OpenIdConnectOptions> oidcOptions,
    IOptions<IdentityHubOptions> options,
    ILogger<IdentityHubLogoutHandler> logger)
    : INotificationAsyncHandler<UserLogoutSuccessNotification>
{
    public async Task HandleAsync(UserLogoutSuccessNotification notification, CancellationToken cancellationToken)
    {
        var userKey = await GetUserKeyAsync(notification.AffectedUserId);
        if (userKey is null)
            return;

        var idToken = externalLoginService.GetExternalLoginTokens(userKey.Value)
            .FirstOrDefault(x => x.LoginProvider == IdentityHubLoginComposer.ProviderName && x.Name == OpenIdConnectParameterNames.IdToken)
            ?.Value;
        if (string.IsNullOrEmpty(idToken))
            return; // not an Identity Hub login

        var url = await IdentityHubSignOut.BuildEndSessionUrlAsync(
            oidcOptions.Get(IdentityHubLoginComposer.ProviderName), options.Value, idToken, cancellationToken);
        if (url is null)
        {
            logger.LogWarning("User {UserKey} was only signed out of Umbraco: Identity Hub's end-session endpoint is unknown", userKey);
            return;
        }

        notification.SignOutRedirectUrl = url;
    }

    // AffectedUserId may be the user's int id or its key.
    private async Task<Guid?> GetUserKeyAsync(string? userId)
    {
        if (int.TryParse(userId, NumberStyles.Integer, CultureInfo.InvariantCulture, out var id))
            return userService.GetUserById(id)?.Key;
        if (Guid.TryParse(userId, out var key))
            return (await userService.GetAsync(key))?.Key;
        return null;
    }
}

/// <summary>Builds Identity Hub's OIDC end-session URL from its discovery document.</summary>
public static class IdentityHubSignOut
{
    public static async Task<string?> BuildEndSessionUrlAsync(
        OpenIdConnectOptions oidc, IdentityHubOptions hub, string idToken, CancellationToken cancellationToken)
    {
        if (oidc.ConfigurationManager is null)
            return null;

        var configuration = await oidc.ConfigurationManager.GetConfigurationAsync(cancellationToken);
        if (string.IsNullOrEmpty(configuration.EndSessionEndpoint))
            return null;

        var url = $"{configuration.EndSessionEndpoint}?id_token_hint={Uri.EscapeDataString(idToken)}";
        if (!string.IsNullOrEmpty(hub.PostLogoutRedirectUri))
            url += $"&post_logout_redirect_uri={Uri.EscapeDataString(hub.PostLogoutRedirectUri)}";
        return url;
    }
}
