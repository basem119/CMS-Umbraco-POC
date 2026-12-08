using System.Text.Json;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.IO;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Strings;
using Umbraco.Extensions;

namespace UmbracoHeadless.Provisioning;

/// <summary>
/// Creates the sample media and content tree and publishes it (except one deliberate draft).
/// Runs only when the content tree has no Home Page yet.
/// </summary>
public sealed class SampleContentProvisioner(
    IContentService contentService,
    IMediaService mediaService,
    MediaFileManager mediaFileManager,
    MediaUrlGeneratorCollection mediaUrlGenerators,
    IShortStringHelper shortStringHelper,
    IContentTypeBaseServiceProvider contentTypeBaseServiceProvider,
    IHostEnvironment hostEnvironment,
    ILogger<SampleContentProvisioner> logger)
{
    // IContentService / IMediaService still take integer user ids in v18; -1 is the built-in super user.
    private const int UserId = -1;
    private static readonly string[] AllCultures = ["*"];

    public void EnsureSampleContent()
    {
        if (contentService.GetRootContent().Any(c => c.ContentType.Alias == ContentTypeAliases.HomePage))
        {
            logger.LogInformation("Provisioning: sample content already exists, skipping");
            return;
        }

        // ---------- Media ----------
        IMedia folder = mediaService.CreateMedia("POC Images", Constants.System.Root, Constants.Conventions.MediaTypes.Folder, UserId);
        mediaService.Save(folder, UserId);

        IMedia hero = CreateImage(folder, "Newsroom Hero", "hero-newsroom.jpg");
        IMedia headlessImg = CreateImage(folder, "Headless CMS", "headless-cms.jpg");
        IMedia umbracoImg = CreateImage(folder, "Understanding Umbraco", "understanding-umbraco.jpg");
        IMedia apiImg = CreateImage(folder, "API-Driven Architecture", "api-driven.jpg");
        IMedia strategyImg = CreateImage(folder, "Content Strategy", "content-strategy.jpg");

        // ---------- Content tree ----------
        IContent home = contentService.Create("Home", Constants.System.Root, ContentTypeAliases.HomePage, UserId);
        home.SetValue("pageTitle", "The Content Desk");
        home.SetValue("description",
            "Insights on headless content management, Umbraco and API-first architecture. "
            + "Every word on this page is authored in Umbraco and delivered to Angular through the Content Delivery API.");
        home.SetValue("heroImage", MediaPickerValue(hero));
        Save(home);

        IContent categories = contentService.Create("Categories", home, ContentTypeAliases.CategoryFolder, UserId);
        Save(categories);
        IContent articles = contentService.Create("Articles", home, ContentTypeAliases.ArticleFolder, UserId);
        Save(articles);

        IContent technology = CreateCategory(categories, "Technology",
            "Platforms, frameworks and engineering practices behind modern digital experiences.");
        IContent business = CreateCategory(categories, "Business",
            "Strategy, operations and the business value of content and technology investments.");

        IContent introArticle = CreateArticle(articles, "Introduction to Headless CMS",
            summary: "What does \"headless\" really mean, and why are teams separating content management from presentation? A practical introduction to the architecture.",
            author: "Sarah Mitchell",
            published: new DateTime(2026, 11, 18),
            category: technology,
            image: headlessImg,
            body: """
                <p>A traditional CMS owns everything: it stores content, renders HTML templates and serves pages. A <strong>headless CMS</strong> keeps the first job and hands the rest to someone else. Content is modelled, edited and published in the CMS, then delivered as structured JSON over an API to any number of front ends.</p>
                <h2>Why teams go headless</h2>
                <ul>
                  <li><strong>Freedom of front end.</strong> Use Angular, a mobile app, a kiosk or a voice assistant: they all read the same API.</li>
                  <li><strong>Independent release cycles.</strong> Front-end teams ship without redeploying the CMS, and editors publish without waiting for a release.</li>
                  <li><strong>Reuse.</strong> A single article can appear on the website, in the app and in a newsletter without being copied.</li>
                </ul>
                <h2>What you give up</h2>
                <p>Headless is not free. Features such as in-context preview, page building and URL management move from the CMS to the front end. Plan for them early.</p>
                <blockquote><p>Treat content as data, and presentation as a consumer of that data.</p></blockquote>
                <p>In this proof of concept, Umbraco is the content hub and Angular is just one consumer of its <em>Content Delivery API</em>.</p>
                """);

        IContent umbracoArticle = CreateArticle(articles, "Understanding Umbraco",
            summary: "Umbraco is an open-source CMS built on ASP.NET Core. Here is how its document types, data types and content tree fit together.",
            author: "James Carter",
            published: new DateTime(2026, 11, 25),
            category: technology,
            image: umbracoImg,
            body: """
                <p><strong>Umbraco</strong> is a mature, open-source content management system built on ASP.NET Core. It is popular with .NET teams because it can be extended in C# and runs anywhere .NET runs.</p>
                <h2>The building blocks</h2>
                <ol>
                  <li><strong>Data Types</strong> configure a property editor, for example a text box, a rich text editor or a media picker.</li>
                  <li><strong>Document Types</strong> define the shape of a piece of content: its properties, validation and which children it allows.</li>
                  <li><strong>Content</strong> nodes are created from Document Types and arranged in a tree, then published.</li>
                </ol>
                <h2>Umbraco as a headless CMS</h2>
                <p>Since version 12, Umbraco ships the <em>Content Delivery API</em>: a read-only REST API that returns published content as JSON. It supports querying by document type, sorting, paging and expanding related items, with no custom code required.</p>
                <p>Editors keep the familiar Backoffice, and developers get a clean JSON contract.</p>
                """);

        IContent apiArticle = CreateArticle(articles, "API-Driven Architecture",
            summary: "API-first platforms let organisations deliver one source of truth to every channel. We look at the business case and the operating model behind it.",
            author: "Priya Sharma",
            published: new DateTime(2026, 12, 1),
            category: business,
            image: apiImg,
            body: """
                <p>An <strong>API-driven architecture</strong> treats every capability, including content, as a service with a well-defined contract. Channels become consumers rather than owners of data.</p>
                <h2>The business case</h2>
                <ul>
                  <li><strong>Faster time to market:</strong> new channels reuse existing APIs instead of rebuilding content.</li>
                  <li><strong>Lower risk:</strong> back end and front end can be upgraded independently.</li>
                  <li><strong>Better governance:</strong> one source of truth, one publishing workflow.</li>
                </ul>
                <h2>Operating model</h2>
                <p>Content teams own the model and the words. Product teams own the experiences. The API contract is the agreement between them, so version it and document it like any other product.</p>
                <p>Start small: expose a single content type, measure adoption, and grow the model as new channels arrive.</p>
                """);

        // Unpublished draft: proves the Delivery API never exposes unpublished content.
        CreateArticle(articles, "Content Strategy for 2027 (Draft)",
            summary: "A work-in-progress outlook on content operations. This article is saved but not published, so the Delivery API must not return it.",
            author: "Editorial Team",
            published: new DateTime(2026, 12, 15),
            category: business,
            image: strategyImg,
            body: "<p>Draft: this article has not been published yet.</p>",
            publish: false);

        home.SetValue("featuredArticles", string.Join(",",
            new[] { introArticle, umbracoArticle }.Select(a => Udi.Create(Constants.UdiEntityType.Document, a.Key).ToString())));
        Save(home);

        // Publish parents before children.
        foreach (IContent node in new[] { home, categories, articles, technology, business, introArticle, umbracoArticle, apiArticle })
        {
            PublishResult result = contentService.Publish(node, AllCultures, UserId);
            if (!result.Success)
            {
                throw new InvalidOperationException($"Could not publish '{node.Name}': {result.Result}");
            }
        }

        logger.LogInformation("Provisioning: sample content created and published");
    }

    private IContent CreateCategory(IContent parent, string name, string description)
    {
        IContent category = contentService.Create(name, parent, ContentTypeAliases.Category, UserId);
        category.SetValue("categoryName", name);
        category.SetValue("description", description);
        Save(category);
        return category;
    }

    private IContent CreateArticle(
        IContent parent, string title, string summary, string author, DateTime published,
        IContent category, IMedia image, string body, bool publish = true)
    {
        IContent article = contentService.Create(title, parent, ContentTypeAliases.Article, UserId);
        article.SetValue("title", title);
        article.SetValue("summary", summary);
        article.SetValue("body", RichTextValue(body));
        article.SetValue("author", author);
        article.SetValue("publishedDate", published);
        article.SetValue("category", Udi.Create(Constants.UdiEntityType.Document, category.Key).ToString());
        article.SetValue("featuredImage", MediaPickerValue(image));
        Save(article);
        return article;
    }

    private IMedia CreateImage(IMedia folder, string name, string fileName)
    {
        string path = Path.Combine(hostEnvironment.ContentRootPath, "SeedData", "Media", fileName);
        IMedia media = mediaService.CreateMedia(name, folder, Constants.Conventions.MediaTypes.Image, UserId);
        using (FileStream stream = System.IO.File.OpenRead(path))
        {
            media.SetValue(mediaFileManager, mediaUrlGenerators, shortStringHelper, contentTypeBaseServiceProvider,
                Constants.Conventions.Media.File, fileName, stream);
        }

        var result = mediaService.Save(media, UserId);
        if (!result.Success)
        {
            throw new InvalidOperationException($"Could not save media '{name}'.");
        }

        return media;
    }

    private void Save(IContent content)
    {
        OperationResult result = contentService.Save(content, UserId);
        if (!result.Success)
        {
            throw new InvalidOperationException($"Could not save '{content.Name}': {result.Result}");
        }
    }

    /// <summary>Stored value format of the Media Picker (Umbraco.MediaPicker3) property editor.</summary>
    private static string MediaPickerValue(IMedia media) => JsonSerializer.Serialize(new[]
    {
        new { key = Guid.NewGuid(), mediaKey = media.Key, mediaTypeAlias = media.ContentType.Alias, crops = Array.Empty<object>(), focalPoint = (object?)null },
    });

    /// <summary>Stored value format of the Rich Text (Umbraco.RichText) property editor.</summary>
    private static string RichTextValue(string html) => JsonSerializer.Serialize(new { markup = html.Trim(), blocks = (object?)null });
}
