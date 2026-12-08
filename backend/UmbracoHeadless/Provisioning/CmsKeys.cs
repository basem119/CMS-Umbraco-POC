namespace UmbracoHeadless.Provisioning;

/// <summary>Document Type aliases used by the POC (these are what the Delivery API filters on).</summary>
public static class ContentTypeAliases
{
    public const string HomePage = "homePage";
    public const string Article = "article";
    public const string Category = "category";
    public const string ArticleFolder = "articleFolder";
    public const string CategoryFolder = "categoryFolder";
}

/// <summary>
/// Fixed keys so the schema is identical on every machine that provisions it.
/// </summary>
public static class ContentTypeKeys
{
    public static readonly Guid HomePage = new("6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5e01");
    public static readonly Guid Article = new("6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5e02");
    public static readonly Guid Category = new("6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5e03");
    public static readonly Guid ArticleFolder = new("6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5e04");
    public static readonly Guid CategoryFolder = new("6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5e05");
}

public static class DataTypeKeys
{
    public static readonly Guid ArticlePicker = new("6b1c3d5e-0a1f-4c2b-9d3e-1a2b3c4d5f01");
}
