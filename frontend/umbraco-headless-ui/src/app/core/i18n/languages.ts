/**
 * Languages of the site. They must match the languages configured in Umbraco (Settings › Languages)
 * and its domains (Culture and Hostnames on the Home node):
 *   code     URL prefix in Angular AND in the Umbraco content routes ("/en/...", "/ar/...")
 *   culture  Umbraco culture (ISO code), sent to the Delivery API as Accept-Language
 *   locale   Angular locale for dates (registered in app.config.ts)
 */
export interface Language {
  code: string;
  culture: string;
  locale: string;
  dir: 'ltr' | 'rtl';
  /** Name of the language in that language, for the switcher. */
  label: string;
}

export const LANGUAGES: readonly Language[] = [
  { code: 'en', culture: 'en-US', locale: 'en-US', dir: 'ltr', label: 'English' },
  { code: 'ar', culture: 'ar', locale: 'ar', dir: 'rtl', label: 'العربية' },
];

export const DEFAULT_LANGUAGE = LANGUAGES[0];

export function findLanguage(code: string | null | undefined): Language | undefined {
  return LANGUAGES.find((language) => language.code === code?.toLowerCase());
}
