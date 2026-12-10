import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, computed, effect, inject, signal } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { DEFAULT_LANGUAGE, LANGUAGES, Language, findLanguage } from './languages';
import { FALLBACK_TRANSLATIONS, TRANSLATIONS, TranslationKey } from './translations';

const STORAGE_KEY = 'content-desk.language';

/**
 * The current site language. It comes from the URL prefix ("/en/...", "/ar/...", set by the route
 * guard), drives the Accept-Language header of every Delivery API call (language interceptor), the
 * <html lang/dir> attributes (RTL for Arabic) and the UI texts.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  // The Router is fetched when needed: the router itself depends on this service (title strategy).
  private readonly injector = inject(Injector);

  readonly languages = LANGUAGES;
  private readonly language = signal<Language>(DEFAULT_LANGUAGE);
  readonly current = this.language.asReadonly();
  readonly code = computed(() => this.language().code);
  readonly culture = computed(() => this.language().culture);

  /**
   * Routes of the content shown on the page in each culture (Delivery API "cultures"), e.g.
   * { "en-US": "/en/articles/hello/", "ar": "/ar/articles/مرحبا/" }. Lets the language switcher go
   * to the translated URL when the slug differs per language. Empty = just swap the URL prefix.
   */
  private readonly alternates = signal<Readonly<Record<string, string>>>({});

  constructor() {
    effect(() => {
      const language = this.language();
      const html = this.document.documentElement;
      html.lang = language.culture;
      html.dir = language.dir;
    });
  }

  /** Called for every URL with a language prefix; remembered for later prefix-less URLs. */
  use(code: string): void {
    const language = findLanguage(code);
    if (!language) {
      return;
    }
    if (language !== this.language()) {
      this.language.set(language);
    }
    try {
      localStorage.setItem(STORAGE_KEY, language.code);
    } catch {
      // storage unavailable (private mode): the URL still carries the language
    }
  }

  /** Language for URLs without a prefix: last choice, else the browser's languages, else English. */
  preferred(): Language {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    const browser = (this.document.defaultView?.navigator.languages ?? []).map(
      (tag) => tag.split('-')[0],
    );
    return (
      [stored, ...browser].map(findLanguage).find((language) => !!language) ?? DEFAULT_LANGUAGE
    );
  }

  /** UI text in the current language, with {placeholders} filled in. */
  t(key: TranslationKey, params?: Record<string, string | number>): string {
    const text = TRANSLATIONS[this.language().code]?.[key] ?? FALLBACK_TRANSLATIONS[key] ?? key;
    return params
      ? text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match))
      : text;
  }

  /** Router commands for a path in the current language: "/articles" → ["/", "ar", "articles"]. */
  link(commands: string | readonly unknown[]): unknown[] {
    const parts = typeof commands === 'string' ? [commands] : [...commands];
    const [first, ...rest] = parts;
    const firstSegments = typeof first === 'string' ? first.split('/').filter(Boolean) : [first];
    return ['/', this.code(), ...firstSegments, ...rest];
  }

  setAlternates(alternates: Readonly<Record<string, string>> | null | undefined): void {
    this.alternates.set(alternates ?? {});
  }

  /** URL of the current page in another language (used by the language switcher). */
  switchUrl(target: Language, currentUrl: string): UrlTree {
    const router = this.injector.get(Router);
    const cmsPath = this.alternates()[target.culture];
    if (cmsPath) {
      // CMS route "/ar/articles/x/": its first segment is the domain prefix of that culture.
      const segments = cmsPath.split('/').filter(Boolean);
      if (findLanguage(segments[0])) {
        segments.shift();
      }
      return router.createUrlTree(['/', target.code, ...segments]);
    }

    const tree = router.parseUrl(currentUrl);
    const primary = tree.root.children['primary'];
    const segments = primary?.segments.map((segment) => segment.path) ?? [];
    if (findLanguage(segments[0])) {
      segments.shift();
    }
    return router.createUrlTree(['/', target.code, ...segments], {
      queryParams: tree.queryParams,
      fragment: tree.fragment ?? undefined,
    });
  }
}
