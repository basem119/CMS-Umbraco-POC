import { Routes } from '@angular/router';

// Angular routes mirror the CMS content routes (/articles/{slug}, /categories/{slug}),
// so a CMS route path from the Delivery API can be used directly as an Angular link.
export const routes: Routes = [
  {
    path: '',
    title: 'The Content Desk · Umbraco Headless POC',
    loadComponent: () => import('./features/home/home').then((m) => m.HomeComponent),
  },
  {
    path: 'articles',
    title: 'Articles · The Content Desk',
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
    title: 'Not found · The Content Desk',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFoundComponent),
  },
];
