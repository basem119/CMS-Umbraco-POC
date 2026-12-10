<#
.SYNOPSIS
  Registers the Umbraco Backoffice as an OpenID Connect client in a LOCAL Identity Hub, and stores
  the client secret in this project's user-secrets.

.DESCRIPTION
  Identity Hub has no UI/API that can create this client correctly (its API-created clients have
  PKCE off and store the secret unhashed, which IdentityServer4 then rejects), so the client is
  written directly into Identity Hub's ConfigurationDb tables, the same way IdentityServer4's own
  seeding does:
    ClientId       UmbracoHeadlessBackoffice (confidential, authorization_code + PKCE)
    Redirect URI   <UmbracoUrl>/signin-oidc-identityhub
    Post-logout    <UmbracoUrl>/umbraco
    Scopes         openid, profile, email
  A new random secret is generated on every run (re-running rotates it). Only its SHA-256 hash is
  stored in Identity Hub; the plain value goes to user-secrets as IdentityHub:ClientSecret and is
  never printed.

  Runs psql inside the local Identity Hub PostgreSQL container. LOCAL DEVELOPMENT ONLY: never point
  this at a shared or production database.

.EXAMPLE
  ./scripts/register-identityhub-client.ps1
  ./scripts/register-identityhub-client.ps1 -Database identityhub_local -DbUser postgres -Container ih-postgres
#>
param(
  [string]$Database = 'identityhub_local',  # Identity Hub database name in the container
  [string]$DbUser = 'postgres',
  [string]$Container = 'ih-postgres',
  [string]$ClientId = 'UmbracoHeadlessBackoffice',
  [string]$UmbracoUrl = 'https://localhost:5101'
)

$ErrorActionPreference = 'Stop'
$projectPath = Join-Path $PSScriptRoot '..\backend\UmbracoHeadless\UmbracoHeadless.csproj'

# --- Secret: random value for Umbraco, SHA-256 (Base64) for Identity Hub, like IdentityServer4's Sha256()
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$secret = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
$sha = [Security.Cryptography.SHA256]::Create()
$secretHash = [Convert]::ToBase64String($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($secret)))

$redirectUri = "$UmbracoUrl/signin-oidc-identityhub"
$postLogoutUri = "$UmbracoUrl/umbraco"

# Child rows (secrets, grant types, URIs, scopes) are removed with the client (ON DELETE CASCADE).
$sql = @"
\set ON_ERROR_STOP on
BEGIN;
DELETE FROM "Clients" WHERE "ClientId" = '$ClientId';

INSERT INTO "Clients" (
  "Enabled", "ClientId", "ProtocolType", "RequireClientSecret", "ClientName", "Description",
  "RequireConsent", "AllowRememberConsent", "AlwaysIncludeUserClaimsInIdToken",
  "RequirePkce", "AllowPlainTextPkce", "RequireRequestObject", "AllowAccessTokensViaBrowser",
  "FrontChannelLogoutSessionRequired", "BackChannelLogoutSessionRequired", "AllowOfflineAccess",
  "IdentityTokenLifetime", "AccessTokenLifetime", "AuthorizationCodeLifetime",
  "AbsoluteRefreshTokenLifetime", "SlidingRefreshTokenLifetime", "RefreshTokenUsage",
  "UpdateAccessTokenClaimsOnRefresh", "RefreshTokenExpiration", "AccessTokenType",
  "EnableLocalLogin", "IncludeJwtId", "AlwaysSendClientClaims", "ClientClaimsPrefix",
  "Created", "DeviceCodeLifetime", "NonEditable")
VALUES (
  true, '$ClientId', 'oidc', true, 'Umbraco Headless Backoffice', 'Local dev: Umbraco Backoffice login (UmbracoHeadlessPOC)',
  false, true, false,
  true, false, false, false,
  true, true, false,
  300, 3600, 300,
  2592000, 1296000, 1,
  false, 1, 0,
  true, true, false, 'client_',
  now(), 300, false);

INSERT INTO "ClientSecrets" ("ClientId", "Description", "Value", "Type", "Created")
SELECT "Id", 'UmbracoHeadlessPOC user-secrets', '$secretHash', 'SharedSecret', now() FROM "Clients" WHERE "ClientId" = '$ClientId';
INSERT INTO "ClientGrantTypes" ("ClientId", "GrantType")
SELECT "Id", 'authorization_code' FROM "Clients" WHERE "ClientId" = '$ClientId';
INSERT INTO "ClientRedirectUris" ("ClientId", "RedirectUri")
SELECT "Id", '$redirectUri' FROM "Clients" WHERE "ClientId" = '$ClientId';
INSERT INTO "ClientPostLogoutRedirectUris" ("ClientId", "PostLogoutRedirectUri")
SELECT "Id", '$postLogoutUri' FROM "Clients" WHERE "ClientId" = '$ClientId';
INSERT INTO "ClientScopes" ("ClientId", "Scope")
SELECT c."Id", s.scope FROM "Clients" c, (VALUES ('openid'), ('profile'), ('email')) AS s(scope) WHERE c."ClientId" = '$ClientId';
COMMIT;

SELECT c."ClientId", c."RequirePkce",
       (SELECT string_agg("Scope", ' ') FROM "ClientScopes" WHERE "ClientId" = c."Id") AS scopes,
       (SELECT string_agg("RedirectUri", ' ') FROM "ClientRedirectUris" WHERE "ClientId" = c."Id") AS redirect_uris
FROM "Clients" c WHERE c."ClientId" = '$ClientId';
"@

Write-Host "Registering client '$ClientId' in database '$Database' (container $Container)..."
$sql | docker exec -i $Container psql -U $DbUser -d $Database
if ($LASTEXITCODE -ne 0) { throw "psql failed (exit $LASTEXITCODE). Nothing was changed in Identity Hub." }

dotnet user-secrets set 'IdentityHub:ClientSecret' $secret --project $projectPath | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not store the secret in user-secrets. Re-run the script (it rotates the secret).' }

Write-Host "Done. Secret stored in user-secrets (IdentityHub:ClientSecret)."
Write-Host "Identity Hub reads clients from the database on each request: no restart needed. Restart Umbraco to pick up the secret."
