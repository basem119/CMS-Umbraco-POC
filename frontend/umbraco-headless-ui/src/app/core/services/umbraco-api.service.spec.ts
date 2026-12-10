import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { UmbracoApiService } from './umbraco-api.service';
import { apiErrorInterceptor } from '../interceptors/api-error.interceptor';
import { languageInterceptor } from '../interceptors/language.interceptor';
import { LanguageService } from '../i18n/language.service';
import { ApiError } from '../models/content.model';
import { environment } from '../../../environments/environment';

const API = environment.umbraco.apiBaseUrl;
const MEDIA = environment.umbraco.mediaBaseUrl;

// Fixture trimmed from a real Umbraco 18.3.2 Delivery API response.
const articleItem = {
  contentType: 'article',
  name: 'Introduction to Headless CMS',
  createDate: '2026-12-03T11:47:27.2802559',
  updateDate: '2026-12-03T11:47:28.8952217',
  route: { path: '/en/articles/introduction-to-headless-cms/', queryString: null, startItem: { id: 'home-id', path: 'home' } },
  id: 'a48c5e79-1783-4a24-acb1-3df02f9ac3ab',
  properties: {
    title: 'Introduction to Headless CMS',
    summary: 'What does headless really mean?',
    body: { markup: '<p>Hello <img src="/media/abc/inline.jpg"></p>', blocks: [] },
    featuredImage: [
      {
        focalPoint: null,
        crops: [],
        id: 'media-id',
        name: 'Headless CMS',
        mediaType: 'Image',
        url: '/media/lscfgunx/headless-cms.jpg',
        extension: 'jpg',
        width: 1600,
        height: 900,
        bytes: 98129,
        properties: {},
      },
    ],
    author: 'Sarah Mitchell',
    publishedDate: '2026-11-18T00:00:00',
    category: {
      contentType: 'category',
      name: 'Technology',
      createDate: '2026-12-03T11:47:27',
      updateDate: '2026-12-03T11:47:28',
      route: { path: '/en/categories/technology/', queryString: null, startItem: { id: 'home-id', path: 'home' } },
      id: '711d813d-3a96-4899-b379-51b7e1a207c0',
      properties: {},
    },
  },
  cultures: {},
};

describe('UmbracoApiService', () => {
  let service: UmbracoApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([languageInterceptor, apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(UmbracoApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('queries articles by Document Type with sorting and paging', async () => {
    const result = firstValueFrom(service.getArticles({ skip: 3, take: 3 }));

    const req = http.expectOne((r) => r.url === `${API}/content`);
    expect(req.request.params.getAll('filter')).toEqual(['contentType:article']);
    expect(req.request.params.getAll('sort')).toEqual(['publishedDate:desc']);
    expect(req.request.params.get('skip')).toBe('3');
    expect(req.request.params.get('take')).toBe('3');
    req.flush({ total: 4, items: [articleItem] });

    const page = await result;
    expect(page.total).toBe(4);
    const article = page.items[0];
    expect(article.slug).toBe('introduction-to-headless-cms');
    expect(article.image?.url).toBe(`${MEDIA}/media/lscfgunx/headless-cms.jpg`);
    expect(article.bodyHtml).toContain(`src="${MEDIA}/media/abc/inline.jpg"`);
    expect(article.category).toEqual({ id: '711d813d-3a96-4899-b379-51b7e1a207c0', name: 'Technology', slug: 'technology' });
  });

  it('adds the category filter when a category is selected', () => {
    service.getArticles({ categoryId: 'cat-1' }).subscribe();
    const req = http.expectOne((r) => r.url === `${API}/content`);
    expect(req.request.params.getAll('filter')).toEqual(['contentType:article', 'category:cat-1']);
    req.flush({ total: 0, items: [] });
  });

  it('retrieves a single article by its content route', async () => {
    const result = firstValueFrom(service.getArticle('introduction-to-headless-cms'));
    http.expectOne(`${API}/content/item/en/articles/introduction-to-headless-cms`).flush(articleItem);
    expect((await result).title).toBe('Introduction to Headless CMS');
  });

  it('maps categories, using categoryName and falling back to the node name', async () => {
    const result = firstValueFrom(service.getCategories());
    const req = http.expectOne((r) => r.url === `${API}/content`);
    expect(req.request.params.getAll('filter')).toEqual(['contentType:category']);
    req.flush({
      total: 2,
      items: [
        { ...articleItem.properties.category, properties: { categoryName: 'Tech', description: 'All things tech' } },
        { ...articleItem.properties.category, id: 'b', name: 'Business', properties: { categoryName: null, description: null } },
      ],
    });
    const categories = await result;
    expect(categories.map((c) => c.name)).toEqual(['Tech', 'Business']);
    expect(categories[0].slug).toBe('technology');
  });

  it('turns HTTP failures into a typed ApiError', async () => {
    const result = firstValueFrom(service.getArticle('missing'));
    http.expectOne(`${API}/content/item/en/articles/missing`).flush(null, { status: 404, statusText: 'Not Found' });
    await expect(result).rejects.toMatchObject<Partial<ApiError>>({
      status: 404,
      message: 'This content does not exist or has not been published.',
    });
  });

  it('asks for content in the current language', async () => {
    TestBed.inject(LanguageService).use('ar');
    const result = firstValueFrom(service.getArticle('introduction-to-headless-cms'));

    const req = http.expectOne(`${API}/content/item/ar/articles/introduction-to-headless-cms`);
    expect(req.request.headers.get('Accept-Language')).toBe('ar');
    req.flush({
      ...articleItem,
      route: { ...articleItem.route, path: '/ar/articles/introduction-to-headless-cms/' },
      cultures: {
        'en-US': { ...articleItem.route, path: '/en/articles/introduction-to-headless-cms/' },
        ar: { ...articleItem.route, path: '/ar/articles/مقدمة/' },
      },
    });

    expect((await result).alternatePaths).toEqual({
      'en-US': '/en/articles/introduction-to-headless-cms/',
      ar: '/ar/articles/مقدمة/',
    });
  });

  it('sends Accept-Language on queries and translates error messages', async () => {
    TestBed.inject(LanguageService).use('ar');
    service.getCategories().subscribe();
    const query = http.expectOne((r) => r.url === `${API}/content`);
    expect(query.request.headers.get('Accept-Language')).toBe('ar');
    query.flush({ total: 0, items: [] });

    const result = firstValueFrom(service.getArticle('missing'));
    http.expectOne(`${API}/content/item/ar/articles/missing`).flush(null, { status: 404, statusText: 'Not Found' });
    await expect(result).rejects.toMatchObject<Partial<ApiError>>({ message: 'هذا المحتوى غير موجود أو لم يُنشر.' });
  });
});
