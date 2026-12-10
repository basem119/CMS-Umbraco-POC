import { Routes } from '@angular/router';
import {
  activateLanguage,
  isSupportedLanguage,
  redirectToPreferredLanguage,
  redirectWithLanguagePrefix,
} from './core/i18n/language.routing';

// Angular routes mirror the CMS content routes, language prefix included (/en/articles/{slug},
// /ar/categories/{slug}), so a CMS route path from the Delivery API can be used directly as a link.
// Route titles are translation keys (see TranslatedTitleStrategy).
const pageRoutes: Routes = [
  {
    path: '',
    title: 'brand.name',
    loadComponent: () => import('./features/home/home').then((m) => m.HomeComponent),
  },
  {
    path: 'articles',
    title: 'nav.articles',
    loadComponent: () => import('./features/articles/articles').then((m) => m.ArticlesComponent),
  },
  {
    path: 'articles/:slug',
    loadComponent: () =>
      import('./features/article-details/article-details').then((m) => m.ArticleDetailsComponent),
  },
  {
    path: 'categories',
    loadComponent: () => import('./features/categories/categories').then((m) => m.CategoriesComponent),
  },
  {
    path: 'categories/:slug',
    loadComponent: () => import('./features/categories/categories').then((m) => m.CategoriesComponent),
  },
  {
    path: '**',
    title: 'notFound.title',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFoundComponent),
  },
];

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: redirectToPreferredLanguage },
  { path: ':lang', canMatch: [isSupportedLanguage], canActivate: [activateLanguage], children: pageRoutes },
  { path: '**', redirectTo: redirectWithLanguagePrefix },
];
