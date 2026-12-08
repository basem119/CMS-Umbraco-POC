# Architecture

## 1. Headless architecture in one picture

```
                    EDITORS                                         VISITORS
                       │                                                │
                       ▼                                                ▼
   ┌────────────────────────────────────────┐            ┌──────────────────────────────┐
   │ Umbraco Backoffice (https://…:5001)    │            │ Angular SPA (http://…:4200)  │
   │  - create / edit / publish content     │            │  - routing, layout, styling  │
   │  - Document Types, Data Types, media   │            │  - calls the Delivery API    │
   └──────────────┬─────────────────────────┘            └──────────────┬───────────────┘
                  │ Management API (authenticated)                       │ GET JSON (public, CORS)
                  ▼                                                      ▼
   ┌────────────────────────────────────────────────────────────────────────────────────┐
   │ Umbraco CMS 18 on ASP.NET Core (.NET 10)                                            │
   │                                                                                     │
   │  Content services ──publish──► Published cache (HybridCache) ──► Delivery API v2    │
   │        │                              │                         /umbraco/delivery/  │
   │        ▼                              └──► Examine index ───────► api/v2/content    │
   │  SQLite database                          (DeliveryApiContentIndex)                 │
   │  wwwroot/media (image files) ──────────────────────────────────► /media/…           │
   └────────────────────────────────────────────────────────────────────────────────────┘
```

In a traditional ("coupled") CMS, the CMS also renders the HTML pages. In this **headless** setup, Umbraco only manages and delivers content as JSON, and rendering is entirely Angular's job. Any other channel (a mobile app, kiosk or another site) could use the same API without changes in the CMS.

## 2. Backend responsibilities (Umbraco)

| Responsibility | How |
|---|---|
| Content modelling | Document Types `homePage`, `article`, `category` (+ two folder types) built from Data Types |
| Editing and workflow | Backoffice: save, publish, unpublish, recycle bin, version history |
| Storage | SQLite database (development); media files in `wwwroot/media` |
| Delivery | Built-in **Content Delivery API v2**: read-only, public, published content only |
| Querying | Delivery API index (Examine/Lucene): `contentType` filter, sorting, paging. Extended with a `category:` filter and `publishedDate:` sort via official extension points ([ArticleQueryExtensions.cs](../backend/UmbracoHeadless/DeliveryApi/ArticleQueryExtensions.cs)) |
| CORS | ASP.NET Core CORS policy that allows only configured origins (`Cors:AllowedOrigins`) |
| Reproducible setup | [Provisioning/](../backend/UmbracoHeadless/Provisioning) creates the schema and sample content via Umbraco's official services on first start |

There are **no custom controllers or endpoints.** The only custom backend code is the provisioning (setup automation) and the query extensions (which plug into the standard `/content` endpoint).

### Security model

* **Editors** authenticate with Umbraco's own Backoffice login. It is built into Umbraco, HTTPS only, and configured with nothing extra.
* **The Delivery API is public and read-only** (`PublicAccess: true`) and only exposes **published** content. Drafts, unpublished and trashed items are never returned. This was verified (see API-REFERENCE.md §7).
* **CORS** allows only `http://localhost:4200` in development and nothing by default.
* **Secrets** (admin credentials, imaging HMAC key) live in `dotnet user-secrets`, not in configuration files or frontend code.
* There is no Identity Server, no custom auth service and no company infrastructure.

## 3. Frontend responsibilities (Angular)

```
src/app/
├── core/
│   ├── models/          content.model.ts (raw Delivery API types), article / category / home-page models
│   ├── services/        umbraco-api.service.ts (the only HTTP client), content-mappers.ts
│   ├── interceptors/    api-error.interceptor.ts (centralised HTTP error handling)
│   └── utils/           load-state.ts (loading / success / error state for templates)
├── shared/components/   header, footer, article-card, loading, message-panel, content-source
├── features/            home, articles, article-details, categories, not-found (lazy-loaded routes)
├── app.routes.ts        /, /articles, /articles/:slug, /categories, /categories/:slug
└── app.config.ts        router (component input binding), HttpClient (fetch + interceptor)
```

| Responsibility | Implementation |
|---|---|
| Routing | Angular Router with lazy-loaded standalone components. Routes mirror the CMS routes (`/articles/{slug}`). |
| API access | `UmbracoApiService` (HttpClient + RxJS). Base URL from `environment.ts`. |
| Typing | Raw response interfaces modelled on **real** responses, mapped to view models in `ContentMapper` |
| Media | Relative URLs (`/media/…`) are made absolute with `environment.umbraco.mediaBaseUrl` |
| Rich text | `[innerHTML]` binding, so Angular's built-in sanitizer strips unsafe markup. No `bypassSecurityTrust…`. |
| States | Every request becomes `LoadState<T>` (`loading` → `success` / `error`), shown as loading, error (with retry) and empty states |
| Errors | `apiErrorInterceptor` turns `HttpErrorResponse` into a typed `ApiError` with a readable message |
| Responsive UI | Global design tokens in `styles.css`, CSS grid with `auto-fill`, mobile navigation toggle |

The frontend contains **no hard-coded content**. Every title, text, image, category and article comes from the API. Publishing new content therefore needs no frontend change or rebuild.

## 4. Content flow

```
Editor                Umbraco                                   Angular                     Visitor
  │  Save (draft)        │                                         │                           │
  ├─────────────────────►│ stored in DB, NOT in published cache    │                           │
  │  Publish             │                                         │                           │
  ├─────────────────────►│ published cache + Delivery API index    │                           │
  │                      │ updated immediately                     │      open /articles       │
  │                      │                                         │◄──────────────────────────┤
  │                      │ GET /content?filter=contentType:article │                           │
  │                      │◄────────────────────────────────────────┤                           │
  │                      │ 200 { total, items[] } (JSON)           │                           │
  │                      ├────────────────────────────────────────►│ map → render cards        │
  │                      │ GET /media/xxxx/image.jpg               │                           │
  │                      │◄────────────────────────────────────────┤─────────────────────────►│
```

## 5. API integration (which page calls what)

| Angular page | Delivery API request(s) |
|---|---|
| Home `/` | `GET /content/item/?expand=properties[featuredArticles]` (Home node, featured articles expanded) · `GET /content?filter=contentType:article&sort=publishedDate:desc&take=3` · `GET /content?filter=contentType:category&sort=name:asc` |
| Articles `/articles?page=n` | `GET /content?filter=contentType:article&sort=publishedDate:desc&skip={(n-1)*3}&take=3` · categories (for the filter chips) |
| Article `/articles/{slug}` | `GET /content/item/articles/{slug}` · related: `GET /content?filter=contentType:article&filter=category:{id}&…` |
| Categories `/categories[/{slug}]` | `GET /content?filter=contentType:category&sort=name:asc` · selected: `GET /content?filter=contentType:article&filter=category:{id}&sort=publishedDate:desc` |

## 6. Key design decisions

| Decision | Reason |
|---|---|
| Umbraco **18.3.2** (latest stable). The installed template package was 19.0.0-rc3, so it was pinned to 18.3.2. | Stable release. .NET 10. |
| SQLite | Officially supported by Umbraco for development. No database server needed. |
| Code-based provisioning via Umbraco services | Reproducible. The same validation as the Backoffice. No third-party packages (such as uSync) needed for a POC. |
| Category `name` property alias is `categoryName` | `name` is reserved in Umbraco (`InvalidPropertyTypeAlias`). |
| Category filter as a Delivery API extension, not a custom endpoint | Keeps the single, standard API contract. The real `/content` endpoint gains `filter=category:{id}`. |
| HTTPS port 5001 alongside HTTP 5000 | The required API URL is `http://localhost:5000`, but Umbraco's Backoffice login rejects plain HTTP. |
| Original media URLs (no `?width=` resizing) | Umbraco requires HMAC-signed image-processing URLs once a key exists (secure default). The 1600×900 images are about 100 KB. |
| Angular routes mirror CMS routes | `route.path` from the API maps 1:1 to an Angular URL. |
