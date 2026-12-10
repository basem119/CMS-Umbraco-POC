import { ApiContent, ApiMedia, ApiRichText } from './content.model';
import { Category, CategoryProperties } from './category.model';

/** Properties of the `article` Document Type, as returned by the Delivery API. */
export interface ArticleProperties {
  title: string | null;
  summary: string | null;
  body: ApiRichText | null;
  featuredImage: ApiMedia[] | null;
  author: string | null;
  /** ISO date without offset, e.g. "2026-11-18T00:00:00". */
  publishedDate: string | null;
  /** Picked Category. Its properties are only populated when expanded. */
  category: ApiContent<Partial<CategoryProperties>> | null;
}

export type ArticleContent = ApiContent<ArticleProperties>;

export interface ArticleImage {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

/** View model used by the UI. */
export interface Article {
  id: string;
  contentType: string;
  /** Last segment of the CMS route, e.g. "understanding-umbraco". */
  slug: string;
  routePath: string;
  title: string;
  summary: string;
  /** Rich text HTML; rendered through Angular's sanitizer. */
  bodyHtml: string;
  image: ArticleImage | null;
  author: string;
  publishedDate: string | null;
  category: Pick<Category, 'id' | 'name' | 'slug'> | null;
  updateDate: string;
  /** Route per culture, for the language switcher (empty when the content isn't translated). */
  alternatePaths: Record<string, string>;
}
