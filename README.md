# Umbraco Headless CMS – Proof of Concept

A standalone proof of concept that uses **Umbraco CMS 18** as a headless CMS and an **Angular 22** single-page application as the presentation layer. Editors create and publish content in the Umbraco Backoffice th. Angular reads it **only** through Umbraco's built-in **Content Delivery API v2**:ere's no custom backend API, no Identity Server and no company infrastructure.

```
┌────────────────────────────┐        HTTP GET (JSON, public)        ┌──────────────────────────┐
│  Umbraco CMS 18.3.2         │ ◄──────────────────────────────────── │  Angular 22 SPA           │
│  ASP.NET Core / .NET 10     │   /umbraco/delivery/api/v2/content…   │  standalone components    │
│  SQLite                     │   /media/… (images)                   │  HttpClient + RxJS        │
│  Backoffice (editors)       │                                       │  http://localhost:4200    │
│  http://localhost:5100      │                                       └──────────────────────────┘
│  https://localhost:5101     │
└────────────────────────────┘
```

| Document | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Headless architecture, responsibilities, content flow |
| [docs/CMS-SETUP.md](docs/CMS-SETUP.md) | Installation, Backoffice, Document Types, Data Types, content and publishing |
| [docs/API-REFERENCE.md](docs/API-REFERENCE.md) | Endpoints, filtering, sorting, pagination, real response examples |
| [docs/DEMO-GUIDE.md](docs/DEMO-GUIDE.md) | Script for a 5–10 minute technical demo |

## Technology stack

| Layer | Technology | Version |
|---|---|---|
| CMS | Umbraco CMS (official `dotnet new umbraco` template) | 18.3.2 (latest stable) |
| Runtime | ASP.NET Core / .NET SDK | .NET 10 |
| Database | SQLite (officially supported for development) | bundled |
| API | Umbraco Content Delivery API | v2 |
| Frontend | Angular (standalone, zoneless, signals), TypeScript, RxJS | 22.3 / 6.0 / 7.8 |
| Tests | Vitest (Angular CLI default) | 5.x |
| Node.js / npm | | 26.x / 11.x |

## Repository structure

```
UmbracoHeadlessPOC/
├── backend/UmbracoHeadless/          Umbraco CMS application
│   ├── Program.cs                    Umbraco pipeline + CORS
│   ├── appsettings*.json             Delivery API, CORS and provisioning settings (no secrets)
│   ├── Provisioning/                 Creates Data Types, Document Types and sample content on first run
│   ├── DeliveryApi/                  Category filter + publishedDate sort for the Delivery API query
│   └── SeedData/Media/               Sample images used by the provisioning
├── frontend/umbraco-headless-ui/     Angular application
│   └── src/app/{core,shared,features}
├── scripts/e2e-publish-test.ps1      Automated end-to-end publishing test
├── docs/
└── README.md
```

## Prerequisites

* **.NET SDK 10** (`dotnet --list-sdks`)
* **Node.js** 22.22+, 24.15+ or 26+ with npm (`node --version`)
* A trusted **HTTPS development certificate**: `dotnet dev-certs https --trust`
  (the Umbraco Backoffice login only works over HTTPS)
* Windows PowerShell 5.1+ or PowerShell 7 for the optional test script

## Installation and first run

### 1. Backend (Umbraco)

```powershell
cd backend/UmbracoHeadless

# One-time: unattended install with an admin account. Credentials go into user-secrets,
# never into source control. Choose your own email and password (at least 10 characters).
dotnet user-secrets set "Umbraco:CMS:Unattended:InstallUnattended" "true"
dotnet user-secrets set "Umbraco:CMS:Unattended:UnattendedUserName" "Administrator"
dotnet user-secrets set "Umbraco:CMS:Unattended:UnattendedUserEmail" "admin@example.com"
dotnet user-secrets set "Umbraco:CMS:Unattended:UnattendedUserPassword" "<choose-a-strong-password>"

dotnet run
```

On the first start Umbraco:
1. Creates the SQLite database at `umbraco/Data/Umbraco.sqlite.db` and the admin user.
2. Runs the POC **provisioning** (Development only): Data Types, Document Types, sample media and content, all published except one deliberate draft.
3. Builds the Delivery API search index. **The first time, this takes about 1 minute after startup.** Until then the `/content` query endpoint returns `total: 0`, while `/content/item/...` already works.

> If you skip the user-secrets, Umbraco shows its normal install wizard at `https://localhost:5101/umbraco/install`. Complete it and **restart** the app once so the provisioning runs.

### 2. Frontend (Angular)

```powershell
cd frontend/umbraco-headless-ui
npm install
npm start          # ng serve on http://localhost:4200
```

## URLs

| What | URL |
|---|---|
| Angular website | http://localhost:4200 |
| Delivery API base | http://localhost:5100/umbraco/delivery/api/v2 |
| Example: all articles | http://localhost:5100/umbraco/delivery/api/v2/content?filter=contentType:article |
| OpenAPI UI (Development) | https://localhost:5101/umbraco/openapi |
| Delivery API OpenAPI spec | https://localhost:5101/umbraco/openapi/delivery.json |
| Umbraco Backoffice | **https**://localhost:5101/umbraco |
| Media files | http://localhost:5100/media/... |

## Configuration

### Backend: [appsettings.json](backend/UmbracoHeadless/appsettings.json) / [appsettings.Development.json](backend/UmbracoHeadless/appsettings.Development.json)

| Setting | Value | Purpose |
|---|---|---|
| `Umbraco:CMS:DeliveryApi:Enabled` | `true` | Turns on the Content Delivery API |
| `Umbraco:CMS:DeliveryApi:PublicAccess` | `true` | Published content is readable without an API key |
| `Umbraco:CMS:DeliveryApi:RichTextOutputAsJson` | `false` | Rich text returned as HTML `markup` |
| `Umbraco:CMS:DeliveryApi:Media:Enabled` | `true` | Enables the `/media` Delivery API endpoints |
| `Cors:AllowedOrigins` | `[]` (base), `["http://localhost:4200"]` (Development) | Only the Angular dev origin may call the API from a browser |
| `Provisioning:Enabled` | `false` (base), `true` (Development) | Creates schema and sample content on first run |
| `ConnectionStrings:umbracoDbDSN` | SQLite file (Development) | Local database |

Secrets (admin credentials and the imaging HMAC key that Umbraco generates) are kept in **`dotnet user-secrets`**, never in `appsettings*.json`.

### Frontend: [src/environments](frontend/umbraco-headless-ui/src/environments)

| File | Used by | `apiBaseUrl` |
|---|---|---|
| `environment.development.ts` | `ng serve` | `http://localhost:5100/umbraco/delivery/api/v2` |
| `environment.ts` | `ng build` (production) | `https://cms.example.com/...` (placeholder) |

Only public values belong here: the file is shipped to the browser.

## Builds and tests

```powershell
# Backend
cd backend/UmbracoHeadless; dotnet build

# Frontend
cd frontend/umbraco-headless-ui
npm run build          # production build -> dist/
npx ng test --watch=false

# End-to-end publishing test (backend running). Creates, verifies and publishes an article via
# Umbraco's Management API, then checks the Delivery API. -Cleanup moves it to the recycle bin.
./scripts/e2e-publish-test.ps1
./scripts/e2e-publish-test.ps1 -Cleanup
```

## Languages (English / Arabic)

The site exists in English and Arabic. URLs carry the language, and so do the Umbraco content routes (domains `/en` and `/ar` on the Home node): http://localhost:4200/en/articles and http://localhost:4200/ar/articles.

* **Content** comes from Umbraco in the current language. Every Delivery API call sends `Accept-Language` (`en-US` or `ar`), and item routes include the prefix (`/content/item/ar/articles/...`). Content that isn't translated (its Document Type doesn't vary by culture) shows the same text in both languages.
* **UI texts** (menus, buttons, messages) are in `src/app/core/i18n/translations.ts`. Arabic switches the page to right-to-left (`<html dir="rtl">`) and Arabic date formats.
* **Language switcher** in the header. It keeps you on the same page and uses the item's translated URL when its slug differs per language.
* URLs without a language (`/`, `/articles`, old links) redirect to the last language used, or else the browser's language, or else English.
* To add a language: add it in Umbraco (Settings › Languages plus a domain on Home), then in `src/app/core/i18n/languages.ts`, `translations.ts`, and `registerLocaleData` in `app.config.ts`.

## Backoffice login with Identity Hub (optional)

Editors can sign in to the Backoffice with their **local Identity Hub** account (OpenID Connect, authorization code + PKCE). Umbraco's own login stays available. The code is in `backend/UmbracoHeadless/IdentityHubLogin/`, and the login button is in `App_Plugins/IdentityHubLogin/umbraco-package.json`.

1. Run Identity Hub locally on **https://localhost:5000**. Umbraco therefore uses 5100/5101.
2. Register the client once, from the repository root (local Docker database `ih-postgres` / `identityhub_local`):
   ```powershell
   ./scripts/register-identityhub-client.ps1
   ```
   This creates the `UmbracoHeadlessBackoffice` client in Identity Hub (redirect `https://localhost:5101/signin-oidc-identityhub`) and stores a new client secret in user-secrets (`IdentityHub:ClientSecret`). Re-running it rotates the secret.
3. Start Umbraco, open https://localhost:5101/umbraco and choose **Identity Hub**.

On the first login an Umbraco user is created (key = Identity Hub `UserId`). On every login its name, email and user groups are synced from Identity Hub roles through `IdentityHub:RoleMappings` in `appsettings.Development.json`. By default `SuperAdmin` maps to `admin`, and `Umbraco_Editor` and `CMS_ContentEditor` map to `editor`. A user with no mapped role sees an "access denied" page. Logging out of the Backoffice also ends the Identity Hub session. Remove the `IdentityHub` section (or empty `Authority`) to turn the feature off.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `/content?filter=…` returns `{"total":0}` right after the first start | The Delivery API index is built about 1 minute after startup. Wait and retry. If it stays empty, Backoffice › Settings › Examine Management › `DeliveryApiContentIndex` › **Rebuild**. |
| `SQLite Error 14: 'unable to open database file'` in the log on the very first start | Harmless: Umbraco probes for the database before the unattended install creates it. The install continues. |
| Backoffice login fails on `http://localhost:5100/umbraco` | The Backoffice login (OpenIddict) only accepts HTTPS. Use **https://localhost:5101/umbraco** and run `dotnet dev-certs https --trust`. |
| Angular shows "Cannot reach the Umbraco Content Delivery API" | The backend isn't running, or not on port 5100. Start it with `dotnet run` (the launch profile binds 5100/5101). |
| Browser console shows a CORS error | Angular isn't running on `http://localhost:4200`. Add your origin to `Cors:AllowedOrigins` in `appsettings.Development.json`. |
| New content doesn't appear | Check it is **published**, not just saved. Drafts are never returned. Then refresh the page: Angular doesn't cache. |
| Address already in use (5100/5101/4200) | Stop the other process, or change `Properties/launchSettings.json` and the Angular environment file. |
| `?width=400` on a media URL returns 400 | Image-processing URLs must be HMAC-signed (secure default). The POC uses the original image URLs. |
| Identity Hub login: "email … already belongs to another Umbraco user" | The Identity Hub user has the same email as an existing local Umbraco user (e.g. the install admin). Use another Identity Hub account, or change the local user's email. |
| Identity Hub login: 500 at the challenge | Identity Hub isn't running on https://localhost:5000, or its dev certificate isn't trusted. |
| Reset everything | Stop the backend, delete `backend/UmbracoHeadless/umbraco/Data` and `wwwroot/media`, then `dotnet run` again. |
| `InvalidPropertyTypeAlias` | `name` is a reserved property alias in Umbraco. The Category uses `categoryName` instead (see CMS-SETUP.md). |

## Scope and deliberate limitations

* **Independent:** no company repositories, shared libraries, databases or custom auth in the content path. Backoffice editors log in with Umbraco's own login or, optionally, a local Identity Hub account (see above). The Delivery API is public, read-only and returns published content only.
* **No custom endpoints.** The two query extensions (`filter=category:` and `sort=publishedDate:`) plug into Umbraco's official Delivery API extension points and run inside the standard `/content` endpoint.
* Single language (invariant content), no preview mode, no SSR. All of these are supported by Umbraco and Angular, but out of scope for this POC.
