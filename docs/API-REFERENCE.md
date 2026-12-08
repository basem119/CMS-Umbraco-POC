# Content Delivery API v2 Reference (as used by this POC)

All requests and responses in this document were executed against the running POC (Umbraco **18.3.2**). JSON is shortened with `…` only where noted.

> Content keys (`id`) and media folders (`/media/xxxxxxxx/`) are generated during provisioning, so **they differ on every installation**. Look up your own IDs with the queries below (for example `filter=contentType:category`). The Document Type keys are fixed.

**Base URL (development):** `http://localhost:5000/umbraco/delivery/api/v2`
(also served on `https://localhost:5001/...`)

* Read-only, public (`PublicAccess: true`), no API key or token.
* Returns **published** content only.
* OpenAPI document: `https://localhost:5001/umbraco/openapi/delivery.json` (UI: `/umbraco/openapi`).

## 1. Endpoints

| Method and path | Purpose |
|---|---|
| `GET /content` | **Query**: filter, sort and page published content |
| `GET /content/item/{path}` | One item by its **route**, e.g. `/content/item/articles/understanding-umbraco` |
| `GET /content/item/{id}` | One item by its key (GUID) |
| `GET /content/items?id={id}&id={id}` | Several items by key |
| `GET /media/item/{path}` and `/media/item/{id}`, `/media/items`, `/media` | Media library (enabled via `DeliveryApi:Media:Enabled`) |

### Query parameters of `GET /content`

| Parameter | Syntax | Notes |
|---|---|---|
| `filter` | `contentType:{alias}`, `contentType:!{alias}`, `name:{text}`, `createDate>{date}`, `updateDate<{date}` … | Repeatable; filters are combined with AND |
| `filter` *(POC extension)* | `category:{categoryId}`, `category:!{categoryId}` | Articles that reference / don't reference a Category |
| `sort` | `name:asc`, `createDate:desc`, `updateDate:desc`, `sortOrder:asc`, `level:asc`, `path:asc` | Repeatable |
| `sort` *(POC extension)* | `publishedDate:desc` / `publishedDate:asc` | Orders articles by their `publishedDate` property |
| `fetch` | `children:{path or id}`, `descendants:{path or id}`, `ancestors:{path or id}` | Restrict to part of the tree |
| `skip`, `take` | integers (default `skip=0`, `take=10`) | Pagination |
| `expand` | `properties[featuredArticles]`, `properties[category]` | Include the properties of picked items |
| `fields` | `properties[title,publishedDate]` | Return only the listed properties (smaller payloads) |

Optional request headers: `Accept-Language` (multilingual sites), `Start-Item` (multi-site), `Api-Key` + `Preview: true` (drafts; not enabled here).

**Filter syntax check:** the brief's expected syntax `filter=contentType:article` is exactly what Umbraco 18 supports. No deviation.

## 2. Get content: `GET /content`

```http
GET /umbraco/delivery/api/v2/content?take=3
```
`200 OK`: all published content (Home, folders, categories, articles), `total: 8`.

## 3. Articles (Document Type filter)

```http
GET /umbraco/delivery/api/v2/content?filter=contentType:article&sort=publishedDate:desc
```

`200 OK`, `total: 3`. Every item has `"contentType": "article"`. The draft "Content Strategy for 2027 (Draft)" is **not** included. The first item (`body.markup` shortened):

```json
{
  "total": 3,
  "items": [
    {
      "contentType": "article",
      "name": "API-Driven Architecture",
      "createDate": "2026-12-03T11:47:27.4758509",
      "updateDate": "2026-12-03T11:47:29.155354",
      "route": {
        "path": "/articles/api-driven-architecture/",
        "queryString": null,
        "startItem": { "id": "9247a925-a1ee-4639-afd0-b6216e33eb45", "path": "home" }
      },
      "id": "32963e38-ee99-4162-889a-cf7a8184583d",
      "properties": {
        "title": "API-Driven Architecture",
        "summary": "API-first platforms let organisations deliver one source of truth to every channel. …",
        "body": { "markup": "<p>An <strong>API-driven architecture</strong> treats …</p>", "blocks": [] },
        "featuredImage": [
          {
            "focalPoint": null,
            "crops": [],
            "id": "…",
            "name": "API-Driven Architecture",
            "mediaType": "Image",
            "url": "/media/…/api-driven.jpg",
            "extension": "jpg",
            "width": 1600,
            "height": 900,
            "bytes": 97856,
            "properties": {}
          }
        ],
        "author": "Priya Sharma",
        "publishedDate": "2026-12-01T00:00:00",
        "category": {
          "contentType": "category",
          "name": "Business",
          "route": { "path": "/categories/business/", "queryString": null, "startItem": { … } },
          "id": "293aa717-d3b6-4e55-8a8a-51c351f9723b",
          "properties": {}
        }
      },
      "cultures": {}
    }
  ]
}
```

Property aliases verified: `title`, `summary`, `body`, `featuredImage`, `author`, `publishedDate`, `category`.

## 4. Categories

```http
GET /umbraco/delivery/api/v2/content?filter=contentType:category&sort=name:asc&take=1
```

`200 OK` (complete, unshortened response):

```json
{"total":2,"items":[{"contentType":"category","name":"Business","createDate":"2026-12-03T11:47:27.1777205","updateDate":"2026-12-03T11:47:28.7372518","route":{"path":"/categories/business/","queryString":null,"startItem":{"id":"9247a925-a1ee-4639-afd0-b6216e33eb45","path":"home"}},"id":"293aa717-d3b6-4e55-8a8a-51c351f9723b","properties":{"categoryName":"Business","description":"Strategy, operations and the business value of content and technology investments."},"cultures":{}}]}
```
                                                                                0
Property aliases verified: `categoryName`, `description`. (`name` is reserved in Umbraco, see CMS-SETUP.md.)

### Articles of one category (POC extension)

```http
GET /umbraco/delivery/api/v2/content?filter=contentType:article&filter=category:711d813d-3a96-4899-b379-51b7e1a207c0
```
`200 OK`, `total: 2`: "Introduction to Headless CMS", "Understanding Umbraco" (Technology).
With `category:!711d…` → `total: 1`: "API-Driven Architecture".

**How it works:** [ArticleQueryExtensions.cs](../backend/UmbracoHeadless/DeliveryApi/ArticleQueryExtensions.cs) implements Umbraco's `IContentIndexHandler` (it adds `articleCategoryId` and `articlePublishedDate` to the Delivery API index), plus `IFilterHandler` and `ISortHandler`. Umbraco discovers them automatically. No endpoint is added.

## 5. A specific article (route-based retrieval)

```http
GET /umbraco/delivery/api/v2/content/item/articles/introduction-to-headless-cms
```

`200 OK` (body markup shortened):

```json
{
  "contentType": "article",
  "createDate": "2026-12-03T11:47:27.2802559",
  "updateDate": "2026-12-03T11:47:28.8952217",
  "route": {
    "path": "/articles/introduction-to-headless-cms/",
    "queryString": null,
    "startItem": { "id": "9247a925-a1ee-4639-afd0-b6216e33eb45", "path": "home" }
  },
  "id": "a48c5e79-1783-4a24-acb1-3df02f9ac3ab",
  "name": "Introduction to Headless CMS",
  "properties": {
    "title": "Introduction to Headless CMS",
    "summary": "What does \"headless\" really mean, and why are teams separating content management from presentation? A practical introduction to the architecture.",
    "body": {
      "markup": "<p>A traditional CMS owns everything: … </p>\n<h2>Why teams go headless</h2>\n<ul>…</ul>…",
      "blocks": []
    },
    "featuredImage": [
      {
        "focalPoint": null,
        "crops": [],
        "id": "e7154ed3-77de-416a-be52-adaf17b46071",
        "name": "Headless CMS",
        "mediaType": "Image",
        "url": "/media/lscfgunx/headless-cms.jpg",
        "extension": "jpg",
        "width": 1600,
        "height": 900,
        "bytes": 98129,
        "properties": {}
      }
    ],
    "author": "Sarah Mitchell",
    "publishedDate": "2026-11-18T00:00:00",
    "category": {
      "contentType": "category",
      "createDate": "2026-12-03T11:47:27.1286986",
      "updateDate": "2026-12-03T11:47:28.6300666",
      "route": { "path": "/categories/technology/", "queryString": null, "startItem": { "id": "9247a925-…", "path": "home" } },
      "id": "711d813d-3a96-4899-b379-51b7e1a207c0",
      "name": "Technology",
      "properties": {}
    }
  },
  "cultures": {}
}
```

Notes:
* Route paths are relative to the root node ("Home" is hidden from paths), so Home is `/content/item/` (path `/`).
* The same item is available by key: `GET /content/item/a48c5e79-1783-4a24-acb1-3df02f9ac3ab`.
* Picked items (here `category`) are returned **without properties** unless expanded: `?expand=properties[category]` adds `"properties": {"categoryName": "Technology", "description": "…"}`.

### Home page with expanded featured articles

```http
GET /umbraco/delivery/api/v2/content/item/?expand=properties[featuredArticles]
```
`200 OK`, `contentType: "homePage"`, with properties `pageTitle`, `description`, `heroImage` (media array) and `featuredArticles` (array of 2 articles, with their properties because of `expand`).

## 6. Pagination

```http
GET /umbraco/delivery/api/v2/content?filter=contentType:article&sort=publishedDate:desc&skip=0&take=2&fields=properties[title,publishedDate]
```

`200 OK` (complete, unshortened response):

```json
{"total":3,"items":[{"contentType":"article","name":"API-Driven Architecture","createDate":"2026-12-03T11:47:27.4758509","updateDate":"2026-12-03T11:47:29.155354","route":{"path":"/articles/api-driven-architecture/","queryString":null,"startItem":{"id":"9247a925-a1ee-4639-afd0-b6216e33eb45","path":"home"}},"id":"32963e38-ee99-4162-889a-cf7a8184583d","properties":{"title":"API-Driven Architecture","publishedDate":"2026-12-01T00:00:00"},"cultures":{}},{"contentType":"article","name":"Understanding Umbraco","createDate":"2026-12-03T11:47:27.4254934","updateDate":"2026-12-03T11:47:29.0781478","route":{"path":"/articles/understanding-umbraco/","queryString":null,"startItem":{"id":"9247a925-a1ee-4639-afd0-b6216e33eb45","path":"home"}},"id":"8f6bdf07-2775-49c0-a1d3-cec36505f426","properties":{"title":"Understanding Umbraco","publishedDate":"2026-11-25T00:00:00"},"cultures":{}}]}
```

* `total` is the total number of matches, independent of `skip`/`take`. Pages = `ceil(total / take)`.
* Page *n* is `skip = (n - 1) * take`. `skip=2&take=2` returns the third article.
* `fields=properties[…]` trims the payload to the listed properties.
* Invalid values (e.g. `take=abc`) or unknown filters (`filter=foo:bar`) return `400 Bad Request`.

The Angular Articles page uses `take=3` and `skip=(page-1)*3`.

## 7. Verification results

| # | Request | Status | Verified |
|---|---|---|---|
| 1 | `/content` | 200 | All 8 published nodes. The draft is excluded. |
| 2 | `/content?filter=contentType:article` | 200 | `total: 3`. Every item has `contentType = article`. Aliases as in §3. |
| 3 | `/content?filter=contentType:category` | 200 | `total: 2`. `contentType = category`. Aliases `categoryName`, `description`. |
| 4 | `/content/item/articles/introduction-to-headless-cms` | 200 | Full article, rich text markup, media, category reference |
| 5 | `/content/item/articles/content-strategy-for-2027-draft` (unpublished) | **404** | Unpublished content isn't exposed |
| 6 | `/content?…&skip=1&take=1&sort=publishedDate:desc` | 200 | `total: 3`, 1 item ("Understanding Umbraco") |
| 7 | `/content?filter=contentType:article&filter=category:{technology}` | 200 | 2 Technology articles |
| 8 | `/content/item/?expand=properties[featuredArticles]` | 200 | Featured articles with properties |
| 9 | `http://localhost:5000/media/lscfgunx/headless-cms.jpg` | 200 | `image/jpeg`, 98,129 bytes |
| 10 | `/content?take=1` with `Origin: http://localhost:4200` | 200 | `Access-Control-Allow-Origin: http://localhost:4200` |
| 11 | `/content?take=1` with `Origin: http://evil.example` | 200 | No CORS header, so the browser blocks the response |
| 12 | Save (no publish) of a new article, then `/content?filter=contentType:article` | 200 | Total unchanged (3) |
| 13 | Publish it, then the same query | 200 | Total 4, new article first. The route lookup works. |
| 14 | Move it to the recycle bin, then the same query | 200 | Total back to 3 |

Rows 12–14 come from [scripts/e2e-publish-test.ps1](../scripts/e2e-publish-test.ps1).

## 8. Media URLs

* Media Picker values are **always arrays**, even for single-image pickers. Use `[0]`.
* `url` is **relative to the CMS host**, e.g. `/media/lscfgunx/headless-cms.jpg`. The frontend prefixes it with `environment.umbraco.mediaBaseUrl` (`http://localhost:5000`), see `ContentMapper.mediaUrl()`.
* `width`, `height`, `bytes`, `extension` and `focalPoint`/`crops` are included, so image dimensions can be set in HTML (avoids layout shift).
* Rich text may contain `/media/…` references. The frontend rewrites them to absolute URLs too.
* Image-processing query strings (`?width=800`) are **HMAC-protected**: unsigned requests return `400`. This is Umbraco's secure default once `Imaging:HMACSecretKey` is set. The POC uses original images.

## 9. Rich text

With `RichTextOutputAsJson: false`, a Rich Text property is:

```json
"body": { "markup": "<p>…</p><h2>…</h2>", "blocks": [] }
```

Angular renders `markup` through `[innerHTML]`, so Angular's DOM sanitizer removes scripts and unsafe attributes. The POC never bypasses sanitization.
