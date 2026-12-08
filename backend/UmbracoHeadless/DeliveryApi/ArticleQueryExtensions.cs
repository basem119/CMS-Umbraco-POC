using Umbraco.Cms.Core;
using Umbraco.Cms.Core.DeliveryApi;
using Umbraco.Cms.Core.Models;
using UmbracoHeadless.Provisioning;

namespace UmbracoHeadless.DeliveryApi;

// Extensions of the *built-in* Content Delivery API query endpoint (GET /umbraco/delivery/api/v2/content),
// using Umbraco's documented extension points (IContentIndexHandler / IFilterHandler / ISortHandler).
// No custom endpoints: Umbraco discovers these types automatically and the standard API gains:
//   filter=category:{categoryId}       -> articles that reference the given Category
//   sort=publishedDate:desc|asc        -> order by the Article "publishedDate" property

/// <summary>Adds two fields to the Delivery API content index for Article nodes.</summary>
public sealed class ArticleIndexHandler : IContentIndexHandler
{
    internal const string CategoryField = "articleCategoryId";
    internal const string PublishedDateField = "articlePublishedDate";

    public IEnumerable<IndexFieldValue> GetFieldValues(IContent content, string? culture)
    {
        if (content.ContentType.Alias != ContentTypeAliases.Article)
        {
            return [];
        }

        var values = new List<IndexFieldValue>();

        if (UdiParser.TryParse(content.GetValue<string>("category", published: true), out GuidUdi? categoryUdi))
        {
            values.Add(new IndexFieldValue { FieldName = CategoryField, Values = [categoryUdi.Guid.ToString("D")] });
        }

        DateTime? publishedDate = content.GetValue<DateTime?>("publishedDate", published: true);
        if (publishedDate.HasValue)
        {
            values.Add(new IndexFieldValue { FieldName = PublishedDateField, Values = [publishedDate.Value] });
        }

        return values;
    }

    public IEnumerable<IndexField> GetFields() =>
    [
        new() { FieldName = CategoryField, FieldType = FieldType.StringRaw, VariesByCulture = false },
        new() { FieldName = PublishedDateField, FieldType = FieldType.Date, VariesByCulture = false },
    ];
}

/// <summary>filter=category:{guid}[,{guid}] (or category:!{guid} to exclude).</summary>
public sealed class CategoryFilterHandler : IFilterHandler
{
    private const string Prefix = "category:";

    public bool CanHandle(string query) => query.StartsWith(Prefix, StringComparison.OrdinalIgnoreCase);

    public FilterOption BuildFilterOption(string filter)
    {
        string value = filter[Prefix.Length..];
        bool negate = value.StartsWith('!');
        string[] ids = value.TrimStart('!')
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(id => Guid.TryParse(id, out Guid guid) ? guid.ToString("D") : id)
            .ToArray();

        return new FilterOption
        {
            FieldName = ArticleIndexHandler.CategoryField,
            Values = ids,
            Operator = negate ? FilterOperation.IsNot : FilterOperation.Is,
        };
    }
}

/// <summary>sort=publishedDate:desc (or :asc).</summary>
public sealed class PublishedDateSortHandler : ISortHandler
{
    private const string Prefix = "publishedDate:";

    public bool CanHandle(string query) => query.StartsWith(Prefix, StringComparison.OrdinalIgnoreCase);

    public SortOption BuildSortOption(string sort) => new()
    {
        FieldName = ArticleIndexHandler.PublishedDateField,
        Direction = sort[Prefix.Length..].StartsWith("asc", StringComparison.OrdinalIgnoreCase)
            ? Direction.Ascending
            : Direction.Descending,
    };
}
