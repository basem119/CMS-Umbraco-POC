import { ApiContent } from './content.model';

/** Properties of the `category` Document Type, as returned by the Delivery API. */
export interface CategoryProperties {
  /** "name" is a reserved alias in Umbraco, so the property alias is "categoryName". */
  categoryName: string | null;
  description: string | null;
}

export type CategoryContent = ApiContent<CategoryProperties>;

/** View model used by the UI. */
export interface Category {
  id: string;
  name: string;
  description: string;
  /** Last segment of the CMS route, e.g. "technology". */
  slug: string;
  routePath: string;
  /** Route per culture, for the language switcher (empty when the content isn't translated). */
  alternatePaths: Record<string, string>;
}
