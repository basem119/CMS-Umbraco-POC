using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.ContentTypeEditing;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Services.ContentTypeEditing;

namespace UmbracoHeadless.Provisioning;

/// <summary>
/// Creates the POC Data Types and Document Types through Umbraco's official editing services
/// (the same services the Backoffice Management API uses), so every Umbraco validation rule applies.
/// Idempotent: anything that already exists is left untouched.
/// </summary>
public sealed class CmsSchemaProvisioner(
    IDataTypeService dataTypeService,
    IContentTypeService contentTypeService,
    IContentTypeEditingService contentTypeEditingService,
    PropertyEditorCollection propertyEditors,
    IConfigurationEditorJsonSerializer configurationSerializer,
    ILogger<CmsSchemaProvisioner> logger)
{
    private static readonly Guid UserKey = Constants.Security.SuperUserKey;

    public async Task EnsureSchemaAsync()
    {
        // Built-in Data Types that ship with every Umbraco install (looked up by their fixed keys).
        IDataType textstring = await RequireDataTypeAsync(Constants.DataTypes.Guids.TextstringGuid);
        IDataType textarea = await RequireDataTypeAsync(Constants.DataTypes.Guids.TextareaGuid);
        IDataType richText = await RequireDataTypeAsync(Constants.DataTypes.Guids.RichtextEditorGuid);
        IDataType imagePicker = await RequireDataTypeAsync(Constants.DataTypes.Guids.MediaPicker3SingleImageGuid);
        IDataType contentPicker = await RequireDataTypeAsync(Constants.DataTypes.Guids.ContentPickerGuid);
        IDataType datePicker = await RequireDataTypeAsync(Constants.DataTypes.Guids.DatePickerGuid);

        // --- Category -----------------------------------------------------------------------
        IContentType category = await EnsureContentTypeAsync(ContentTypeKeys.Category, ContentTypeAliases.Category, "Category", "icon-tag color-orange",
            "A topic that groups related articles.",
            allowedAsRoot: false,
            groups: [("Category", [
                // "name" is a reserved property alias in Umbraco (it clashes with the built-in node Name),
                // so the category display name property uses the alias "categoryName".
                Prop("categoryName", "Name", textstring, mandatory: true, description: "Display name of the category."),
                Prop("description", "Description", textarea, description: "Short description shown on the categories page."),
            ])]);

        // --- Article ------------------------------------------------------------------------
        IContentType article = await EnsureContentTypeAsync(ContentTypeKeys.Article, ContentTypeAliases.Article, "Article", "icon-newspaper color-blue",
            "A news / editorial article delivered to the Angular frontend.",
            allowedAsRoot: false,
            groups: [
                ("Content", [
                    Prop("title", "Title", textstring, mandatory: true),
                    Prop("summary", "Summary", textarea, mandatory: true,
                        regex: @"^[\s\S]{1,300}$", regexMessage: "The summary must be 300 characters or fewer.",
                        description: "Teaser text used on cards and listings (max 300 characters)."),
                    Prop("body", "Body", richText, mandatory: true),
                ]),
                ("Metadata", [
                    Prop("featuredImage", "Featured Image", imagePicker),
                    Prop("author", "Author", textstring, mandatory: true),
                    Prop("publishedDate", "Published Date", datePicker, mandatory: true),
                    Prop("category", "Category", contentPicker, mandatory: true, description: "Pick a Category node."),
                ]),
            ]);

        // --- Folders (structure only, no properties) ---------------------------------------------
        IContentType categoryFolder = await EnsureContentTypeAsync(ContentTypeKeys.CategoryFolder, ContentTypeAliases.CategoryFolder, "Category Folder", "icon-folder color-orange",
            "Container for Category nodes.", allowedAsRoot: false, groups: [],
            allowedChildren: [category], listView: Constants.DataTypes.Guids.ListViewContentGuid);

        IContentType articleFolder = await EnsureContentTypeAsync(ContentTypeKeys.ArticleFolder, ContentTypeAliases.ArticleFolder, "Article Folder", "icon-folder color-blue",
            "Container for Article nodes.", allowedAsRoot: false, groups: [],
            allowedChildren: [article], listView: Constants.DataTypes.Guids.ListViewContentGuid);

        // --- Custom Data Type: multi-article picker (Multinode Treepicker restricted to Articles) ---
        IDataType articlePicker = await EnsureArticlePickerAsync(article.Key);

        // --- Home Page ----------------------------------------------------------------------
        await EnsureContentTypeAsync(ContentTypeKeys.HomePage, ContentTypeAliases.HomePage, "Home Page", "icon-home color-green",
            "The site root. Holds the hero section and featured articles.",
            allowedAsRoot: true,
            groups: [("Hero", [
                Prop("pageTitle", "Page Title", textstring, mandatory: true),
                Prop("description", "Description", textarea),
                Prop("heroImage", "Hero Image", imagePicker),
                Prop("featuredArticles", "Featured Articles", articlePicker, description: "Articles highlighted on the home page."),
            ])],
            allowedChildren: [articleFolder, categoryFolder]);
    }

    private async Task<IDataType> RequireDataTypeAsync(Guid key)
        => await dataTypeService.GetAsync(key)
           ?? throw new InvalidOperationException($"Built-in data type {key} was not found.");

    private async Task<IDataType> EnsureArticlePickerAsync(Guid articleTypeKey)
    {
        IDataType? existing = await dataTypeService.GetAsync(DataTypeKeys.ArticlePicker);
        if (existing is not null)
        {
            return existing;
        }

        if (!propertyEditors.TryGet(Constants.PropertyEditors.Aliases.MultiNodeTreePicker, out IDataEditor? editor))
        {
            throw new InvalidOperationException("Multinode Treepicker property editor is not available.");
        }

        var dataType = new DataType(editor, configurationSerializer)
        {
            Key = DataTypeKeys.ArticlePicker,
            Name = "Article Picker",
            EditorUiAlias = "Umb.PropertyEditorUi.ContentPicker",
            DatabaseType = ValueStorageType.Ntext,
            ConfigurationData = new Dictionary<string, object>
            {
                ["startNode"] = new Dictionary<string, object> { ["type"] = "content" },
                ["filter"] = articleTypeKey.ToString(),
                ["minNumber"] = 0,
                ["maxNumber"] = 6,
                ["ignoreUserStartNodes"] = false,
            },
        };

        var result = await dataTypeService.CreateAsync(dataType, UserKey);
        if (!result.Success)
        {
            throw new InvalidOperationException($"Could not create data type 'Article Picker': {result.Status}");
        }

        logger.LogInformation("Provisioning: created data type {Name}", dataType.Name);
        return result.Result;
    }

    private async Task<IContentType> EnsureContentTypeAsync(
        Guid key,
        string alias,
        string name,
        string icon,
        string description,
        bool allowedAsRoot,
        (string Group, PropertyDefinition[] Properties)[] groups,
        IContentType[]? allowedChildren = null,
        Guid? listView = null)
    {
        IContentType? existing = contentTypeService.Get(alias);
        if (existing is not null)
        {
            return existing;
        }

        var containers = new List<ContentTypePropertyContainerModel>();
        var properties = new List<ContentTypePropertyTypeModel>();
        for (int g = 0; g < groups.Length; g++)
        {
            var container = new ContentTypePropertyContainerModel
            {
                Key = Guid.NewGuid(),
                Name = groups[g].Group,
                Type = "Group",
                SortOrder = g,
            };
            containers.Add(container);

            PropertyDefinition[] defs = groups[g].Properties;
            for (int p = 0; p < defs.Length; p++)
            {
                PropertyDefinition d = defs[p];
                properties.Add(new ContentTypePropertyTypeModel
                {
                    Key = Guid.NewGuid(),
                    ContainerKey = container.Key,
                    SortOrder = p,
                    Alias = d.Alias,
                    Name = d.Name,
                    Description = d.Description,
                    DataTypeKey = d.DataType.Key,
                    Validation = new PropertyTypeValidation
                    {
                        Mandatory = d.Mandatory,
                        MandatoryMessage = d.Mandatory ? $"{d.Name} is required." : null,
                        RegularExpression = d.Regex,
                        RegularExpressionMessage = d.RegexMessage,
                    },
                });
            }
        }

        var model = new ContentTypeCreateModel
        {
            Key = key,
            Alias = alias,
            Name = name,
            Icon = icon,
            Description = description,
            AllowedAsRoot = allowedAsRoot,
            ListView = listView,
            Containers = containers,
            Properties = properties,
            AllowedContentTypes = (allowedChildren ?? [])
                .Select((c, i) => new ContentTypeSort(c.Key, i, c.Alias))
                .ToArray(),
        };

        var result = await contentTypeEditingService.CreateAsync(model, UserKey);
        if (!result.Success || result.Result is null)
        {
            throw new InvalidOperationException($"Could not create document type '{alias}': {result.Status}");
        }

        logger.LogInformation("Provisioning: created document type {Alias}", alias);
        return result.Result;
    }

    private static PropertyDefinition Prop(
        string alias, string name, IDataType dataType, bool mandatory = false,
        string? regex = null, string? regexMessage = null, string? description = null)
        => new(alias, name, dataType, mandatory, regex, regexMessage, description);

    private sealed record PropertyDefinition(
        string Alias, string Name, IDataType DataType, bool Mandatory,
        string? Regex, string? RegexMessage, string? Description);
}
