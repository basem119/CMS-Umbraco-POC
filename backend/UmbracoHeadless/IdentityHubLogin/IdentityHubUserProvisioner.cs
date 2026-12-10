using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Umbraco.Cms.Core.Configuration.Models;
using Umbraco.Cms.Core.Models.Membership;
using Umbraco.Cms.Core.Security;
using Umbraco.Cms.Core.Services;

namespace UmbracoHeadless.IdentityHubLogin;

/// <summary>
/// Makes sure an Identity Hub user has a matching Umbraco Backoffice user before Umbraco signs them in:
/// creates it on first login (key = Identity Hub UserId), links it to the Identity Hub login, and keeps
/// its name, email and user groups in step with Identity Hub on every login. Identity Hub is the
/// source of truth for the groups: groups not mapped from a current role are removed.
/// </summary>
public sealed class IdentityHubUserProvisioner(
    IBackOfficeUserManager userManager,
    IUserService userService,
    IUserGroupService userGroupService,
    IOptions<GlobalSettings> globalSettings,
    IOptions<IdentityHubOptions> options,
    ILogger<IdentityHubUserProvisioner> logger)
{
    public async Task<ProvisionResult> EnsureUserAsync(IdentityHubProfile profile)
    {
        var groups = await GetExistingGroupAliasesAsync(profile);
        if (groups.Count == 0)
        {
            logger.LogWarning(
                "Backoffice login denied for {UserKey} ({Email}): none of the roles [{Roles}] maps to an existing Umbraco user group (IdentityHub:RoleMappings)",
                profile.Key, profile.Email, string.Join(", ", profile.Roles));
            return ProvisionResult.Deny("Your Identity Hub account has no role that gives access to the Umbraco Backoffice.");
        }

        if (await userService.GetAsync(profile.Key) is { } existing)
        {
            if (existing.UserState == UserState.Disabled)
                return ProvisionResult.Deny("Your Umbraco user is disabled.");
            if (existing.IsLockedOut)
                return ProvisionResult.Deny("Your Umbraco user is locked out.");
        }

        var user = await FindByKeyAsync(profile.Key);
        if (user is null)
        {
            // The key is new, so an existing user with this email/username is someone else (e.g. the local admin).
            if (userService.GetByEmail(profile.Email) is not null || userService.GetByUsername(profile.Email) is not null)
            {
                logger.LogWarning("Backoffice login denied for {UserKey}: {Email} already belongs to another Umbraco user", profile.Key, profile.Email);
                return ProvisionResult.Deny($"The email {profile.Email} already belongs to another Umbraco user.");
            }

            var settings = globalSettings.Value;
            user = BackOfficeIdentityUser.CreateNew(settings, profile.Email, profile.Email, settings.DefaultUILanguage, profile.Name, profile.Key);
            user.IsApproved = true;
            foreach (var alias in groups)
                user.AddRole(alias);

            if (Failed(await userManager.CreateAsync(user), "create", profile.Key, out var error))
                return ProvisionResult.Fail(error);

            user = await FindByKeyAsync(profile.Key);
            if (user is null)
                return ProvisionResult.Fail("The Umbraco user was created but could not be loaded.");

            logger.LogInformation("Created Umbraco user {UserKey} ({Email}) from Identity Hub, groups [{Groups}]", profile.Key, profile.Email, string.Join(", ", groups));
        }
        else
        {
            await SyncAsync(user, profile, groups);
        }

        var logins = await userManager.GetLoginsAsync(user);
        if (!logins.Any(x => x.LoginProvider == IdentityHubLoginComposer.ProviderName && x.ProviderKey == profile.Key.ToString()))
        {
            var login = new UserLoginInfo(IdentityHubLoginComposer.ProviderName, profile.Key.ToString(), "Identity Hub");
            if (Failed(await userManager.AddLoginAsync(user, login), "link", profile.Key, out var error))
                return ProvisionResult.Fail(error);
        }

        return ProvisionResult.Ok;
    }

    private async Task SyncAsync(BackOfficeIdentityUser user, IdentityHubProfile profile, HashSet<string> groups)
    {
        if (user.Name != profile.Name || user.Email != profile.Email)
        {
            if (userService.GetByEmail(profile.Email) is { } owner && owner.Key != user.Key)
            {
                logger.LogWarning("Not updating the email of {UserKey}: {Email} belongs to user {Owner}", user.Key, profile.Email, owner.Key);
            }
            else
            {
                user.Name = profile.Name;
                user.Email = profile.Email;
                user.UserName = profile.Email;
                Failed(await userManager.UpdateAsync(user), "update", profile.Key, out _);
            }
        }

        var current = (await userManager.GetRolesAsync(user)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var toAdd = groups.Except(current, StringComparer.OrdinalIgnoreCase).ToArray();
        var toRemove = current.Except(groups, StringComparer.OrdinalIgnoreCase).ToArray();
        if (toAdd.Length > 0)
            Failed(await userManager.AddToRolesAsync(user, toAdd), "add groups to", profile.Key, out _);
        if (toRemove.Length > 0)
            Failed(await userManager.RemoveFromRolesAsync(user, toRemove), "remove groups from", profile.Key, out _);
    }

    // Mapped aliases that exist as Umbraco user groups, in Umbraco's own casing.
    private async Task<HashSet<string>> GetExistingGroupAliasesAsync(IdentityHubProfile profile)
    {
        var mapped = profile.MapToGroupAliases(options.Value.RoleMappings);
        var existing = (await userGroupService.GetAllAsync(0, int.MaxValue)).Items
            .Select(group => group.Alias)
            .ToDictionary(alias => alias, StringComparer.OrdinalIgnoreCase);

        foreach (var missing in mapped.Where(alias => !existing.ContainsKey(alias)))
            logger.LogWarning("IdentityHub:RoleMappings points at user group alias {Alias}, which doesn't exist in Umbraco", missing);

        return mapped.Where(existing.ContainsKey).Select(alias => existing[alias]).ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    private async Task<BackOfficeIdentityUser?> FindByKeyAsync(Guid key) =>
        await userService.GetAsync(key) is { } existing
            ? await userManager.FindByIdAsync(existing.Id.ToString())
            : null;

    private bool Failed(IdentityResult result, string action, Guid key, out string error)
    {
        error = string.Join(", ", result.Errors.Select(x => x.Description));
        if (result.Succeeded)
            return false;

        logger.LogError("Could not {Action} Umbraco user {UserKey}: {Errors}", action, key, error);
        error = $"Could not {action} the Umbraco user: {error}";
        return true;
    }
}

public sealed record ProvisionResult(string? DeniedMessage, string? Error)
{
    public static readonly ProvisionResult Ok = new(null, null);
    public static ProvisionResult Deny(string message) => new(message, null);
    public static ProvisionResult Fail(string error) => new(null, error);
}
