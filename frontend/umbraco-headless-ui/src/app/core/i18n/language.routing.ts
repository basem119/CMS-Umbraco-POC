import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  BaseRouteReuseStrategy,
  CanActivateFn,
  CanMatchFn,
  RedirectFunction,
  Router,
  RouterStateSnapshot,
  TitleStrategy,
} from '@angular/router';
import { LanguageService } from './language.service';
import { findLanguage } from './languages';
import { TranslationKey } from './translations';

/** Only "/en/..." and "/ar/..." match the language route. */
export const isSupportedLanguage: CanMatchFn = (_route, segments) =>
  !!findLanguage(segments[0]?.path);

/** Makes the URL's language the current one, before the page components load their content. */
export const activateLanguage: CanActivateFn = (route) => {
  inject(LanguageService).use(route.params['lang']);
  return true;
};

/** "/" → "/en" (or the preferred language). */
export const redirectToPreferredLanguage: RedirectFunction = () =>
  `/${inject(LanguageService).preferred().code}`;

/** Old or prefix-less links ("/articles?page=2") → "/en/articles?page=2". */
export const redirectWithLanguagePrefix: RedirectFunction = ({ url, queryParams, fragment }) =>
  inject(Router).createUrlTree(
    ['/', inject(LanguageService).preferred().code, ...url.map((segment) => segment.path)],
    {
      queryParams,
      fragment: fragment ?? undefined,
    },
  );

/**
 * Switching language only changes the ":lang" parameter, so Angular would keep the same page
 * components. They load their content once, so recreate them instead: they then fetch it again in
 * the new language.
 */
export class LanguageRouteReuseStrategy extends BaseRouteReuseStrategy {
  override shouldReuseRoute(
    future: ActivatedRouteSnapshot,
    current: ActivatedRouteSnapshot,
  ): boolean {
    return future.routeConfig === current.routeConfig && languageOf(future) === languageOf(current);
  }
}

function languageOf(snapshot: ActivatedRouteSnapshot): string | undefined {
  return snapshot.pathFromRoot.find((route) => route.params['lang'])?.params['lang'];
}

/** Route titles are translation keys ("nav.articles"), shown as "Articles · The Content Desk". */
@Injectable({ providedIn: 'root' })
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly language = inject(LanguageService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot) as TranslationKey | undefined;
    if (key) {
      this.title.setTitle(pageTitle(this.language, this.language.t(key)));
    }
  }
}

/** "Articles" → "Articles · The Content Desk" in the current language. */
export function pageTitle(language: LanguageService, name: string): string {
  const brand = language.t('brand.name');
  return name === brand ? `${brand} · ${language.t('brand.tagline')}` : `${name} · ${brand}`;
}
