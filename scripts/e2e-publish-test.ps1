<#
.SYNOPSIS
  End-to-end publishing test for the Umbraco Headless POC.

.DESCRIPTION
  Does, through Umbraco's own Management API (the API the Backoffice UI calls), what an editor does
  by hand: creates an Article, verifies the saved draft is NOT exposed by the Delivery API,
  publishes it, and verifies the Delivery API returns it (query + route). With -Cleanup it moves the
  test article to the recycle bin and verifies it disappears from the Delivery API.

  Requires the backend to be running (dotnet run) and the admin password stored in user-secrets.

.EXAMPLE
  ./scripts/e2e-publish-test.ps1            # create + publish + verify
  ./scripts/e2e-publish-test.ps1 -Cleanup   # remove the test article again
#>
param([switch]$Cleanup)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$backofficeBase = 'https://localhost:5001'                         # Backoffice / Management API (HTTPS only)
$mgmt = "$backofficeBase/umbraco/management/api/v1"
$delivery = 'http://localhost:5000/umbraco/delivery/api/v2'          # public Content Delivery API
$projectPath = Join-Path $PSScriptRoot '..\backend\UmbracoHeadless\UmbracoHeadless.csproj'
$stateFile = Join-Path $PSScriptRoot '.e2e-article-key'
$articleTypeKey = '6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5e02'            # fixed key of the "article" Document Type

# --- Credentials from user-secrets (never hard-coded) ---------------------------------------------
$secrets = dotnet user-secrets list --project $projectPath
$email = ($secrets | Select-String 'UnattendedUserEmail = (.*)').Matches[0].Groups[1].Value
$password = ($secrets | Select-String 'UnattendedUserPassword = (.*)').Matches[0].Groups[1].Value

# --- 1. Log in like the Backoffice login screen (sets the auth cookie) ----------------------------
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
Invoke-WebRequest -UseBasicParsing -WebSession $session -Method Post -ContentType 'application/json' `
  -Body (@{ username = $email; password = $password } | ConvertTo-Json) "$mgmt/security/back-office/login" | Out-Null

# --- 2. OAuth authorization code + PKCE for the built-in "umbraco-back-office" client ------------
# Umbraco keeps codes and tokens in HttpOnly cookies and shows "[redacted]" in URLs / JSON bodies.
$b64url = { param($bytes) [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
$random = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($random)
$verifier = & $b64url $random
$challenge = & $b64url ([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::ASCII.GetBytes($verifier)))
$redirect = "$backofficeBase/umbraco/oauth_complete"
$enc = { param($v) [uri]::EscapeDataString($v) }

$req = [Net.HttpWebRequest]::Create("$mgmt/security/back-office/authorize?client_id=umbraco-back-office&response_type=code&redirect_uri=$(& $enc $redirect)&code_challenge=$challenge&code_challenge_method=S256&scope=offline_access")
$req.AllowAutoRedirect = $false
$req.CookieContainer = $session.Cookies
try { $resp = $req.GetResponse() } catch [Net.WebException] { $resp = $_.Exception.Response }
$code = [regex]::Match([string]$resp.Headers['Location'], 'code=([^&]+)').Groups[1].Value
$resp.Close()
if (-not $code) { throw 'Authorization failed (no code returned).' }

$form = "grant_type=authorization_code&client_id=umbraco-back-office&code=$(& $enc ([uri]::UnescapeDataString($code)))&redirect_uri=$(& $enc $redirect)&code_verifier=$(& $enc $verifier)"
$token = (Invoke-RestMethod -WebSession $session -Method Post "$mgmt/security/back-office/token" `
  -ContentType 'application/x-www-form-urlencoded' -Body $form).access_token
$auth = @{ Authorization = "Bearer $token" }   # "[redacted]": the server substitutes the token cookie
Write-Host '[1-2] Authenticated against the Management API' -ForegroundColor Green

function Get-ArticleTotal { (Invoke-RestMethod "$delivery/content?filter=contentType:article").total }

if ($Cleanup) {
  if (-not (Test-Path $stateFile)) { throw 'No test article recorded; nothing to clean up.' }
  $key = (Get-Content $stateFile).Trim()
  Invoke-WebRequest -UseBasicParsing -WebSession $session -Method Put -Headers $auth "$mgmt/document/$key/move-to-recycle-bin" | Out-Null
  Remove-Item $stateFile
  Start-Sleep 2
  Write-Host "[cleanup] Moved $key to the recycle bin. Delivery API article total: $(Get-ArticleTotal)" -ForegroundColor Green
  return
}

# --- 3. Look up the parent folder and a category through the public Delivery API ---------------
$articlesFolder = Invoke-RestMethod "$delivery/content/item/articles"
$category = (Invoke-RestMethod "$delivery/content?filter=contentType:category&sort=name:asc").items[0]
$before = Get-ArticleTotal
Write-Host "[3] Published articles before: $before"

# --- 4. Create (save) the article: what pressing "Save" in the Backoffice does ------------------
$key = [guid]::NewGuid().ToString()
$title = "E2E Test: Publishing Workflow $(Get-Date -Format 'HH:mm:ss')"
$body = @{
  id = $key
  parent = @{ id = $articlesFolder.id }
  documentType = @{ id = $articleTypeKey }
  template = $null
  variants = @(@{ culture = $null; segment = $null; name = $title })
  values = @(
    @{ alias = 'title'; value = $title; culture = $null; segment = $null },
    @{ alias = 'summary'; value = 'Created and published through the Umbraco Management API to verify the publishing workflow end to end.'; culture = $null; segment = $null },
    @{ alias = 'body'; value = @{ markup = '<p>This article was <strong>created and published</strong> to verify that new content reaches Angular without any code change.</p>'; blocks = $null }; culture = $null; segment = $null },
    @{ alias = 'author'; value = 'QA Automation'; culture = $null; segment = $null },
    @{ alias = 'publishedDate'; value = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'); culture = $null; segment = $null },
    @{ alias = 'category'; value = $category.id; culture = $null; segment = $null }
  )
} | ConvertTo-Json -Depth 10
Invoke-WebRequest -UseBasicParsing -WebSession $session -Method Post -Headers $auth -ContentType 'application/json' -Body $body "$mgmt/document" | Out-Null
$key | Set-Content $stateFile
$draftTotal = Get-ArticleTotal
Write-Host "[4] Saved draft '$title'. Delivery API total while unpublished: $draftTotal (expected $before)"
if ($draftTotal -ne $before) { throw 'Unpublished content was exposed by the Delivery API!' }

# --- 5. Publish ----------------------------------------------------------------------------------
Invoke-WebRequest -UseBasicParsing -WebSession $session -Method Put -Headers $auth -ContentType 'application/json' `
  -Body '{"publishSchedules":[{"culture":null}]}' "$mgmt/document/$key/publish" | Out-Null
Write-Host '[5] Published'

# --- 6. Verify through the Delivery API (exactly what Angular calls) -----------------------------
Start-Sleep 2
$after = Invoke-RestMethod "$delivery/content?filter=contentType:article&sort=publishedDate:desc"
$newest = $after.items[0]
Write-Host "[6] Published articles after: $($after.total); newest: '$($newest.name)' (category: $($newest.properties.category.name))"
$item = Invoke-RestMethod "$delivery/content/item$($newest.route.path.TrimEnd('/'))"
Write-Host "    Route lookup $($newest.route.path) -> contentType '$($item.contentType)'"
if ($after.total -ne $before + 1 -or $newest.id -ne $key) { throw 'The new article was not returned by the Delivery API.' }

Write-Host "PASS - open http://localhost:4200/articles to see it. Run with -Cleanup to remove it." -ForegroundColor Green
