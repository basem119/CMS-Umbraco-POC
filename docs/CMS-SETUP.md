# CMS Setup

## 1. How the Umbraco project was created

Using the official Umbraco project template (`Umbraco.Templates` 18.3.2):

```powershell
dotnet new install Umbraco.Templates::18.3.2
dotnet new umbraco -n UmbracoHeadless -o backend/UmbracoHeadless `
  --development-database-type SQLite --use-delivery-api -pm PerProject --telemetry-level Minimal
dotnet user-secrets init --project backend/UmbracoHeadless
```

The changes made after that:

| File | Change |
|---|---|
| `Program.cs` | CORS policy (origins from `Cors:AllowedOrigins`) and `app.UseCors(...)` |
| `Properties/launchSettings.json` | Profile `UmbracoHeadless`: `http://localhost:5000;https://localhost:5001` |
| `appsettings.json` | Delivery API settings (`Enabled`, `PublicAccess`, `RichTextOutputAsJson: false`, `Media`), empty CORS list, provisioning off |
| `appsettings.Development.json` | SQLite connection string, CORS `http://localhost:4200`, provisioning on |
| `Provisioning/*` | Creates the schema and sample content (see §3) |
| `DeliveryApi/ArticleQueryExtensions.cs` | Delivery API `category:` filter and `publishedDate:` sort |

## 2. Initial administrator setup

### Option A: unattended install (recommended, used for this POC)

The admin account is created automatically on the first start from **user-secrets** (stored in your user profile, outside the repository):

```powershell
cd backend/UmbracoHeadless
dotnet user-secrets set "Umbraco:CMS:Unattended:InstallUnattended" "true"
dotnet user-secrets set "Umbraco:CMS:Unattended:UnattendedUserName" "Administrator"
dotnet user-secrets set "Umbraco:CMS:Unattended:UnattendedUserEmail" "admin@example.com"
dotnet user-secrets set "Umbraco:CMS:Unattended:UnattendedUserPassword" "<strong-password>"
dotnet run
```

All three user values must be set together, or Umbraco refuses to start. To see your stored values: `dotnet user-secrets list`.

### Option B: install wizard

Don't set the secrets. Run `dotnet run`, open `https://localhost:5001/umbraco/install`, and enter the name, email and password. Choose **SQLite** if asked. Then **restart** the app once so the provisioning runs.

### Logging in to the Backoffice

Open **https://localhost:5001/umbraco** and log in with the admin email and password.

> The Backoffice must be opened over **HTTPS**. Its login (Umbraco's built-in OpenIddict server) rejects plain HTTP with "This server only accepts HTTPS requests". Run `dotnet dev-certs https --trust` once if the browser warns about the certificate.

## 3. Provisioning (Document Types, Data Types and sample content)

**Approach:** on the first start (Development only, `Provisioning:Enabled = true`), the `ProvisioningHandler` runs after Umbraco reaches the *Run* state:

1. [CmsSchemaProvisioner](../backend/UmbracoHeadless/Provisioning/CmsSchemaProvisioner.cs) uses Umbraco's official `IDataTypeService` and `IContentTypeEditingService`, the same services the Backoffice Management API uses, so all of Umbraco's validation rules apply.
2. [SampleContentProvisioner](../backend/UmbracoHeadless/Provisioning/SampleContentProvisioner.cs) uses `IMediaService` and `IContentService` to upload images, create the tree and publish it.

Both steps are **idempotent**: anything that exists is skipped (`Provisioning: sample content already exists, skipping` in the log). Document Types and the custom Data Type have **fixed keys** ([CmsKeys.cs](../backend/UmbracoHeadless/Provisioning/CmsKeys.cs)), so they are identical on every machine. All of this was verified against the running instance (log output and API responses).

### 3.1 Data Types

| Data Type | Property editor | Source | Used by |
|---|---|---|---|
| Textstring | `Umbraco.TextBox` | built-in | titles, author, category name |
| Textarea | `Umbraco.TextArea` | built-in | description, summary |
| Richtext editor | `Umbraco.RichText` (Tiptap) | built-in | article body |
| Image Media Picker | `Umbraco.MediaPicker3`, single image | built-in | heroImage, featuredImage |
| Content Picker | `Umbraco.ContentPicker` | built-in | article › category |
| Date Picker | `Umbraco.DateTime` (date only) | built-in | publishedDate |
| **Article Picker** | `Umbraco.MultiNodeTreePicker`: content tree, **only `article`** allowed, 0–6 items | **created** | homePage › featuredArticles |

### 3.2 Document Types

#### Home Page: `homePage` (icon: home, **allowed at root**)

Group **Hero**

| Property | Alias | Data Type | Validation |
|---|---|---|---|
| Page Title | `pageTitle` | Textstring | mandatory |
| Description | `description` | Textarea | – |
| Hero Image | `heroImage` | Image Media Picker | – |
| Featured Articles | `featuredArticles` | Article Picker (multiple) | max 6 |

Allowed children: `articleFolder`, `categoryFolder`.

#### Article: `article`

Group **Content**

| Property | Alias | Data Type | Validation |
|---|---|---|---|
| Title | `title` | Textstring | mandatory |
| Summary | `summary` | Textarea | mandatory, regex `^[\s\S]{1,300}$` ("300 characters or fewer") |
| Body | `body` | Richtext editor | mandatory |

Group **Metadata**

| Property | Alias | Data Type | Validation |
|---|---|---|---|
| Featured Image | `featuredImage` | Image Media Picker | – |
| Author | `author` | Textstring | mandatory |
| Published Date | `publishedDate` | Date Picker | mandatory |
| Category | `category` | Content Picker | mandatory |

#### Category: `category`

Group **Category**

| Property | Alias | Data Type | Validation |
|---|---|---|---|
| Name | **`categoryName`** | Textstring | mandatory |
| Description | `description` | Textarea | – |

> **Deviation from the brief:** the brief asked for a property alias `name`. Umbraco rejects it (`InvalidPropertyTypeAlias`) because `name` is reserved for the built-in node name. The property is therefore called `categoryName`, with the label "Name". Every Delivery API item still carries the node name in its top-level `name` field.

#### Structure types (no properties)

| Name | Alias | Allowed children | Notes |
|---|---|---|---|
| Article Folder | `articleFolder` | `article` | Shown as a list view in the Backoffice |
| Category Folder | `categoryFolder` | `category` | Shown as a list view in the Backoffice |

No templates are assigned: this is a headless site, so Umbraco renders no pages.

### 3.3 Sample content

```
Content
└── Home                                   homePage    published   (hero image, 2 featured articles)
    ├── Categories                         categoryFolder
    │   ├── Technology                     category
    │   └── Business                       category
    └── Articles                           articleFolder
        ├── Introduction to Headless CMS   article     Technology   2026-11-18
        ├── Understanding Umbraco          article     Technology   2026-11-25
        ├── API-Driven Architecture        article     Business     2026-12-01
        └── Content Strategy for 2027 (Draft)  article  ** saved but NOT published **
Media
└── POC Images                             5 JPG images (1600×900) from SeedData/Media
```

The draft article is intentional: it proves the Delivery API never exposes unpublished content.

### 3.4 Manual alternative (Backoffice)

To build the same schema by hand (e.g. on a clean install with `Provisioning:Enabled = false`):

1. **Settings › Data Types › Create › New Data Type**: name it "Article Picker", choose the editor "Multinode Treepicker", Node type: Content, *Allow items of type*: Article, Maximum: 6. Save. (Create it after the Article Document Type exists.)
2. **Settings › Document Types › Create › Document Type** for each type in §3.2. Enter the name (the alias is derived from it, so check it matches exactly), add the groups and properties with the aliases and validation above, then save.
3. On **Home Page › Structure**, tick *Allow at root* and add Article Folder and Category Folder as allowed children. Add Article to Article Folder and Category to Category Folder.

## 4. Creating and publishing content in the Backoffice

### Create a new article

1. Open **https://localhost:5001/umbraco › Content**.
2. Hover over **Home › Articles**, click **…** (or **+**) › **Create › Article**.
3. Fill in the fields:
   * **Name** (top of the editor). This becomes the URL segment, e.g. `my-new-article`.
   * **Title**, **Summary** (max 300 characters), **Body** (rich text).
   * **Featured Image**: choose an image from *POC Images* or upload a new one.
   * **Author**, **Published Date**, **Category** (pick Technology or Business).
4. Click **Save and publish**. Mandatory fields are validated first.
5. Check: `http://localhost:5000/umbraco/delivery/api/v2/content?filter=contentType:article` now includes the article, and http://localhost:4200/articles shows it after a refresh.

**Save** without publishing stores a draft that the API will **not** return.

### Create a new category

1. **Content › Home › Categories › Create › Category**.
2. Enter the Name (node name), Name (`categoryName`) and Description.
3. **Save and publish**. It appears on http://localhost:4200/categories.

### Feature an article on the home page

**Content › Home › Featured Articles › Choose**, pick articles, then **Save and publish** the Home node.

### Unpublish or delete

* **Unpublish** (Actions menu) removes the item from the API immediately. It remains editable in the Backoffice.
* **Delete** moves it to the recycle bin, which also removes it from the API.

## 5. Publishing configuration

| Aspect | Setting |
|---|---|
| Delivery API exposure | Published content only. `PublicAccess: true` means no API key is needed. |
| Cultures | Invariant (single language) |
| Scheduled publishing | Available in the Backoffice (*Schedule…*). Works with no extra configuration. |
| Preview of drafts via API | Not enabled. It would need `DeliveryApi:ApiKey` plus a `Preview: true` header. |
| Index | `DeliveryApiContentIndex` (Examine). Updated on publish/unpublish. Rebuild from *Settings › Examine Management*. |
