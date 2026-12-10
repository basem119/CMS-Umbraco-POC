namespace UmbracoHeadless.IdentityHubLogin;

/// <summary>
/// Settings for signing in to the Umbraco Backoffice through Identity Hub (IdentityServer4, OpenID Connect).
/// Bound from the "IdentityHub" configuration section. When <see cref="Authority"/> is empty the
/// external login is not registered at all and only Umbraco's own login is available.
/// The client secret is a secret: keep it in user-secrets ("IdentityHub:ClientSecret"), never in appsettings.
/// </summary>
public sealed class IdentityHubOptions
{
    public const string SectionName = "IdentityHub";

    /// <summary>Identity Hub base URL, e.g. https://localhost:5000 (its discovery document is read from there).</summary>
    public string? Authority { get; set; }

    /// <summary>Client registered in Identity Hub for this Backoffice (confidential, authorization_code).</summary>
    public string ClientId { get; set; } = string.Empty;

    public string ClientSecret { get; set; } = string.Empty;

    public string[] Scopes { get; set; } = ["openid", "profile", "email"];

    /// <summary>Where Identity Hub sends the browser after logging out (must be a registered post-logout URI).</summary>
    public string? PostLogoutRedirectUri { get; set; }

    /// <summary>
    /// Identity Hub role name → Umbraco user group alias, e.g. "SuperAdmin" → "admin".
    /// A user needs at least one mapped role to get into the Backoffice. Unmapped roles are ignored.
    /// </summary>
    public Dictionary<string, string> RoleMappings { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Claim names Identity Hub issues (see IdentityClaimsProfileService in Identity Hub).</summary>
    public ClaimNames Claims { get; set; } = new();

    public sealed class ClaimNames
    {
        /// <summary>Identity Hub user id (a GUID). Used as the Umbraco user key, so the link is stable.</summary>
        public string UserId { get; set; } = "UserId";
        public string Email { get; set; } = "email";
        public string Name { get; set; } = "given_name";
        public string Role { get; set; } = "role";
    }
}
