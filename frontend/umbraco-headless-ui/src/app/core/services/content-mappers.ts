import { ApiContent, ApiMedia } from '../models/content.model';
import { Article, ArticleImage, ArticleProperties } from '../models/article.model';
import { Category, CategoryProperties } from '../models/category.model';
import { HomePage, HomePageProperties } from '../models/home-page.model';

/** Converts Delivery API responses into UI view models. */
export class ContentMapper {
  constructor(private readonly mediaBaseUrl: string) {}

  /** Media URLs are returned relative to the CMS ("/media/..."); make them absolute. */
  mediaUrl(url: string | null | undefined): string | null {
    if (!url) {
      return null;
    }
    return /^https?:\/\//i.test(url) ? url : `${this.mediaBaseUrl}${url}`;
  }

  /** Media Picker values are arrays; the POC pickers allow a single image. */
  image(media: ApiMedia[] | null | undefined, fallbackAlt: string): ArticleImage | null {
    const first = media?.[0];
    const url = this.mediaUrl(first?.url);
    if (!first || !url) {
      return null;
    }
    return { url, alt: first.name || fallbackAlt, width: first.width, height: first.height };
  }

  /** Make media references inside rich text absolute too (e.g. images inserted by editors). */
  richText(markup: string | null | undefined): string {
    if (!markup) {
      return '';
    }
    return markup.replace(/(src|href)="\/media\//g, `$1="${this.mediaBaseUrl}/media/`);
  }

  article(content: ApiContent<Partial<ArticleProperties>>): Article {
    const p = content.properties ?? {};
    const title = p.title || content.name;
    return {
      id: content.id,
      contentType: content.contentType,
      slug: slugFromPath(content.route.path),
      routePath: content.route.path,
      title,
      summary: p.summary ?? '',
      bodyHtml: this.richText(p.body?.markup),
      image: this.image(p.featuredImage, title),
      author: p.author ?? '',
      publishedDate: p.publishedDate ?? null,
      category: p.category
        ? { id: p.category.id, name: p.category.name, slug: slugFromPath(p.category.route.path) }
        : null,
      updateDate: content.updateDate,
      alternatePaths: alternatePaths(content),
    };
  }

  category(content: ApiContent<Partial<CategoryProperties>>): Category {
    return {
      id: content.id,
      name: content.properties?.categoryName || content.name,
      description: content.properties?.description ?? '',
      slug: slugFromPath(content.route.path),
      routePath: content.route.path,
      alternatePaths: alternatePaths(content),
    };
  }

  homePage(content: ApiContent<HomePageProperties>): HomePage {
    const p = content.properties;
    const title = p.pageTitle || content.name;
    return {
      id: content.id,
      title,
      description: p.description ?? '',
      heroImage: this.image(p.heroImage, title),
      featuredArticles: (p.featuredArticles ?? []).map((a) => this.article(a)),
    };
  }
}

/** Route of the item in each culture ({ "en-US": "/en/...", "ar": "/ar/..." }); empty for invariant content. */
export function alternatePaths(content: ApiContent<unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(content.cultures ?? {}).map(([culture, route]) => [culture, route.path]));
}

/** "/articles/understanding-umbraco/" -> "understanding-umbraco" */
export function slugFromPath(path: string): string {
  const segments = path.split('/').filter(Boolean);
  return segments.at(-1) ?? '';
}
