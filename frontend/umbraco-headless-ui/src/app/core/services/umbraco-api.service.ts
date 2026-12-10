import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiContent, ContentQueryOptions, PagedApiContent } from '../models/content.model';
import { Article, ArticleContent } from '../models/article.model';
import { Category, CategoryContent } from '../models/category.model';
import { HomePage, HomePageContent } from '../models/home-page.model';
import { ContentMapper } from './content-mappers';
import { LanguageService } from '../i18n/language.service';

export interface Paged<T> {
  total: number;
  items: T[];
}

/**
 * Client for the Umbraco Content Delivery API v2.
 * The only way the frontend talks to the CMS; no custom backend endpoints are involved.
 * Content comes in the current language: routes carry its prefix ("ar/articles/x") and every call
 * sends Accept-Language (languageInterceptor).
 */
@Injectable({ providedIn: 'root' })
export class UmbracoApiService {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);
  private readonly baseUrl = environment.umbraco.apiBaseUrl;
  readonly mapper = new ContentMapper(environment.umbraco.mediaBaseUrl);

  // ---------------------------------------------------------------------------
  // Generic Delivery API calls
  // ---------------------------------------------------------------------------

  /** GET /content?filter=contentType:{alias} with optional extra filters, sorting, paging. */
  getContentByType<TProps>(contentType: string, options: ContentQueryOptions = {}): Observable<PagedApiContent<TProps>> {
    let params = new HttpParams().append('filter', `contentType:${contentType}`);
    for (const filter of options.filters ?? []) {
      params = params.append('filter', filter);
    }
    for (const sort of options.sort ?? []) {
      params = params.append('sort', sort);
    }
    if (options.skip != null) params = params.set('skip', options.skip);
    if (options.take != null) params = params.set('take', options.take);
    if (options.expand) params = params.set('expand', options.expand);
    if (options.fields) params = params.set('fields', options.fields);

    return this.http.get<PagedApiContent<TProps>>(`${this.baseUrl}/content`, { params });
  }

  /** GET /content/item/{path}: fetch a single published item by its CMS route, e.g. "articles/my-article". */
  getContentByRoute<TProps>(route: string, expand?: string): Observable<ApiContent<TProps>> {
    const path = route
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    const params = expand ? new HttpParams().set('expand', expand) : undefined;
    return this.http.get<ApiContent<TProps>>(`${this.baseUrl}/content/item/${path}`, { params });
  }

  // ---------------------------------------------------------------------------
  // POC-specific helpers (typed + mapped to view models)
  // ---------------------------------------------------------------------------

  /** The Home node of the current language (route "/en/", "/ar/"), featured articles expanded. */
  getHomePage(): Observable<HomePage> {
    return this.getContentByRoute<HomePageContent['properties']>(this.homeRoute(), 'properties[featuredArticles]').pipe(
      map((content) => this.mapper.homePage(content as HomePageContent)),
    );
  }

  /** Articles, newest first. Optionally restricted to one category (custom `category:` filter). */
  getArticles(options: { skip?: number; take?: number; categoryId?: string } = {}): Observable<Paged<Article>> {
    return this.getContentByType<ArticleContent['properties']>('article', {
      filters: options.categoryId ? [`category:${options.categoryId}`] : [],
      sort: ['publishedDate:desc'],
      skip: options.skip ?? 0,
      take: options.take ?? 10,
    }).pipe(map((page) => ({ total: page.total, items: page.items.map((item) => this.mapper.article(item)) })));
  }

  /** A single article by its route segment, e.g. "understanding-umbraco". */
  getArticle(slug: string): Observable<Article> {
    return this.getContentByRoute<ArticleContent['properties']>(`${this.language.code()}/articles/${slug}`).pipe(
      map((content) => this.mapper.article(content)),
    );
  }

  /** All categories, alphabetically. */
  getCategories(): Observable<Category[]> {
    return this.getContentByType<CategoryContent['properties']>('category', { sort: ['name:asc'], take: 100 }).pipe(
      map((page) => page.items.map((item) => this.mapper.category(item))),
    );
  }

  /** A single category by its route segment, e.g. "technology". */
  getCategory(slug: string): Observable<Category> {
    return this.getContentByRoute<CategoryContent['properties']>(`${this.language.code()}/categories/${slug}`).pipe(
      map((content) => this.mapper.category(content)),
    );
  }

  /** CMS route of the Home node in the current language, e.g. "/ar/". */
  homeRoute(): string {
    return `/${this.language.code()}/`;
  }

  /** Raw Delivery API URL of an item, shown in the UI so the demo can open the JSON. */
  apiUrlForRoute(routePath: string): string {
    return `${this.baseUrl}/content/item${routePath}`;
  }
}
