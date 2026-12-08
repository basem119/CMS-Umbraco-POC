import { ApiContent, ApiMedia } from './content.model';
import { Article, ArticleImage, ArticleProperties } from './article.model';

/** Properties of the `homePage` Document Type, as returned by the Delivery API. */
export interface HomePageProperties {
  pageTitle: string | null;
  description: string | null;
  heroImage: ApiMedia[] | null;
  featuredArticles: ApiContent<Partial<ArticleProperties>>[] | null;
}

export type HomePageContent = ApiContent<HomePageProperties>;

/** View model used by the UI. */
export interface HomePage {
  id: string;
  title: string;
  description: string;
  heroImage: ArticleImage | null;
  featuredArticles: Article[];
}
