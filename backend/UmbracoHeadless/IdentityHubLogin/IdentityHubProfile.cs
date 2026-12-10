using System.Security.Claims;

namespace UmbracoHeadless.IdentityHubLogin;

/// <summary>
/// The Identity Hub user as the Backoffice login sees it, read from the normalized principal
   /// </summary>
public sealed record IdentityHubProfile(Guid Key, string Email, string Name, IReadOnlySet<string> Roles)
{
    public static IdentityHubProfile? FromPrincipal(ClaimsPrincipal principal)
    {
        if (!Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var key))
            return null;

        var email = principal.FindFirstValue(ClaimTypes.Email);
        if (string.IsNullOrWhiteSpace(email))
            return null;

        var name = principal.FindFirstValue(ClaimTypes.Name);
        var roles = principal.FindAll(ClaimTypes.Role)
            .Select(claim => claim.Value)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        return new IdentityHubProfile(key, email, string.IsNullOrWhiteSpace(name) ? email : name, roles);
    }

    /// <summary>The Umbraco user group aliases this user's Identity Hub roles map to.</summary>
    public HashSet<string> MapToGroupAliases(IReadOnlyDictionary<string, string> roleMappings) =>
        Roles.Where(roleMappings.ContainsKey)
            .Select(role => roleMappings[role])
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
}
