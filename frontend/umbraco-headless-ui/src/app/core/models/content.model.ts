// Raw response types of the Umbraco Content Delivery API v2.
// Shapes taken from real responses of Umbraco 18.3.2 (see docs/API-REFERENCE.md).

/** Route of a content item, e.g. { path: "/articles/understanding-umbraco/" }. */
export interface ApiContentRoute {
  path: string;
  queryString: string | null;
  startItem: { id: string; path: string };
}

/** A content item as returned by /content and /content/item/{path}. */
export interface ApiContent<TProperties = Record<string, unknown>> {
  id: string;
  contentType: string;
  name: string;
  createDate: string;
  updateDate: string;
  route: ApiContentRoute;
  properties: TProperties;
  cultures?: Record<string, ApiContentRoute>;
}

/** Response of GET /content (query endpoint). */
export interface PagedApiContent<TProperties = Record<string, unknown>> {
  total: number;
  items: ApiContent<TProperties>[];
}

/** One item of a Media Picker value. Media Picker values are always arrays. */
export interface ApiMedia {
  id: string;
  name: string;
  mediaType: string;
  /** Relative URL, e.g. "/media/lscfgunx/headless-cms.jpg". */
  url: string;
  extension: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  focalPoint: { left: number; top: number } | null;
  crops: { alias: string; width: number; height: number }[] | null;
  properties: Record<string, unknown>;
}

/** Rich Text Editor value (RichTextOutputAsJson = false). */
export interface ApiRichText {
  markup: string;
  blocks: unknown[];
}

/** Options for the GET /content query endpoint. */
export interface ContentQueryOptions {
  /** Additional `filter` values, e.g. ["category:{id}"]. */
  filters?: string[];
  /** `sort` values, e.g. ["publishedDate:desc"]. */
  sort?: string[];
  skip?: number;
  take?: number;
  /** `expand` value, e.g. "properties[featuredArticles]". */
  expand?: string;
  /** `fields` value, e.g. "properties[title,summary]". */
  fields?: string;
}

/** A failed API call, normalised by the error interceptor. */
export interface ApiError {
  status: number;
  message: string;
  url: string | null;
}
