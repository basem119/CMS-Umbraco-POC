# Demo Guide: Umbraco Headless CMS POC (5–10 minutes)

**Audience:** technical lead. **Goal:** show that Umbraco can serve as a headless CMS for an Angular frontend, with the publishing workflow working end to end and no custom backend API.

## Before the demo (5 minutes of preparation)

1. Start the backend: `cd backend/UmbracoHeadless; dotnet run`. Wait for `Now listening on: http://localhost:5100`.
2. Start the frontend: `cd frontend/umbraco-headless-ui; npm start`.
3. Open these browser tabs:
   1. http://localhost:4200 (Angular site)
   2. https://localhost:5101/umbraco, logged in (Backoffice)
   3. http://localhost:5100/umbraco/delivery/api/v2/content?filter=contentType:article (raw API; a JSON viewer extension helps)
4. Optional: open `frontend/umbraco-headless-ui/src/app/core/services/umbraco-api.service.ts` in the IDE.
5. If a previous run left a test article behind, run `./scripts/e2e-publish-test.ps1 -Cleanup` or delete it in the Backoffice.

## Script

### 1. The problem and the architecture (1 min)

> "We want editors to manage content in a mature CMS, while our Angular team keeps full control of the frontend. Umbraco runs as a headless CMS: it stores and publishes content and exposes it as JSON through its built-in Content Delivery API. Angular is just a consumer. There's no custom backend, no Identity Server and no shared company infrastructure. It's a fully independent stack."

Show the diagram in [ARCHITECTURE.md](ARCHITECTURE.md) §1.

### 2. The website (1.5 min), tab 1

* **Home:** hero, title and description come from the Home node. The **Featured articles** are chosen by an editor (multi-picker). **Latest articles** are sorted by `publishedDate`. **Categories** come from the API too.
* Point at the **"Umbraco CMS · Document Type homePage · View API JSON"** strip and click *View API JSON*: "this is exactly what Angular received."
* **Articles:** cards with image, title, summary, author, date and category.
* Open an article: rich text body, featured image, metadata, "More in Technology" (related articles via a category filter).
* **Categories:** select *Technology*, and only its articles appear.
* Resize the window or open dev-tools mobile mode: responsive layout and hamburger navigation.

### 3. The CMS side (1.5 min), tab 2

* **Content tree:** Home › Categories / Articles. Note the **draft** "Content Strategy for 2027 (Draft)". It exists in the CMS but isn't on the site.
* **Settings › Document Types › Article:** properties, aliases, Data Types, mandatory validation, 300-character regex on Summary.
* **Settings › Data Types › Article Picker:** a Multinode Treepicker restricted to Articles.
* Mention that all of this was **provisioned in code** through Umbraco's official services, so every developer gets the same CMS on first run.

### 4. The API (1.5 min), tab 3

Show these requests (copy from [API-REFERENCE.md](API-REFERENCE.md)):

```
/content?filter=contentType:article                         ← Document Type filtering
/content?filter=contentType:category
/content/item/articles/understanding-umbraco                ← route-based item
/content?filter=contentType:article&sort=publishedDate:desc&skip=0&take=2   ← pagination (total + items)
/content?filter=contentType:article&filter=category:{id}    ← category filter (extension point)
/content/item/articles/content-strategy-for-2027-draft      ← 404: drafts are never exposed
```

Point out: `total` for paging, `contentType`, the property aliases, media `url` (relative) with width and height, and rich text `markup`.

### 5. Live publishing (2–3 min): the key moment

1. Backoffice › **Content › Home › Articles › Create › Article**.
2. Name *"Live demo: Headless publishing"*. Fill in Title, Summary, Body (add a heading and a bullet list), pick a **Featured Image**, Author, today's date, Category **Business**.
3. Click **Save** only, then refresh tab 3: **not there** (drafts aren't public).
4. Click **Publish**, then refresh tab 3: the article appears (`total` goes from 3 to 4).
5. Refresh the Angular **Articles** page: the new article is first, and **pagination appears** (3 per page → 2 pages).
6. Open it: rich text and image render. Then open **Categories › Business**: it's listed there too.

> "No frontend change, no rebuild and no deployment. Publishing in the CMS is the release."

Fallback if typing is slow: run `./scripts/e2e-publish-test.ps1`, which does the same through the Management API and prints each verified step.

### 6. Code walkthrough (1 min, optional)

* `umbraco-api.service.ts`: `getContentByType()`, `getContentByRoute()`, `getArticles()`. Uses HttpClient only. Base URL from the environment file.
* `content.model.ts`: interfaces modelled on real responses.
* `api-error.interceptor.ts` + `load-state.ts`: centralised errors and loading/empty states. Demo it by stopping the backend: the site shows "Cannot reach the Umbraco Content Delivery API…" with a *Try again* button.
* Backend `Program.cs`: only CORS was added to the template. `ArticleQueryExtensions.cs` shows how to extend the official API without custom endpoints.

### 7. Wrap-up and next steps (30 s)

| Topic | Next step for production |
|---|---|
| Hosting | Azure App Service / containers. SQL Server instead of SQLite. Media in Azure Blob Storage. |
| Preview | Enable the Delivery API key and `Preview: true` for draft previews in Angular |
| Performance | Output caching / CDN in front of the Delivery API. Signed image-resize URLs for responsive images. |
| SEO | Angular SSR / prerendering |
| Multilingual | Culture variants and the `Accept-Language` header, which the API already supports |
| Schema deployment | Keep code provisioning, or adopt uSync / Umbraco Deploy for environment promotion |

## Likely questions

| Question | Answer |
|---|---|
| Is the API secure? | It is read-only and returns published content only. It can be made private with an API key (`DeliveryApi:PublicAccess=false`). CORS is restricted to known origins. |
| Why not a custom API? | The Delivery API already covers querying, paging, expansion and routing. Extensions plug into it via official interfaces. |
| How does Angular know the content shape? | TypeScript interfaces mirror the Document Type aliases. The OpenAPI spec is at `/umbraco/openapi/delivery.json`. |
| What if an editor renames a property alias? | The API contract changes. Treat aliases as a versioned contract between the content and frontend teams. |
| Why did the Category use `categoryName`? | `name` is a reserved alias in Umbraco. The node name is still returned as `name`. |
