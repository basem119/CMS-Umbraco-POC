import { Pipe, PipeTransform, inject } from '@angular/core';
import { formatDate } from '@angular/common';
import { LanguageService } from './language.service';
import { TranslationKey } from './translations';

// The pipes are impure so they re-evaluate when the language changes (the header and footer stay
// on the page while the language switches). Their work is a lookup, so this is cheap.

/** {{ 'nav.home' | t }} or {{ 'article.moreIn' | t: { category: name } }} */
@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(key: TranslationKey, params?: Record<string, string | number>): string {
    return this.language.t(key, params);
  }
}

/** [routerLink]="'/articles' | localize" or [routerLink]="['/categories', slug] | localize" */
@Pipe({ name: 'localize', pure: false })
export class LocalizePipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private lastKey = '';
  private lastValue: unknown[] = [];

  transform(commands: string | readonly unknown[]): unknown[] {
    // Return the same array while nothing changed, so routerLink doesn't rebuild its URL every check.
    const key = `${this.language.code()}|${JSON.stringify(commands)}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.lastValue = this.language.link(commands);
    }
    return this.lastValue;
  }
}

/** Dates in the current language's locale: 'mediumDate' | 'longDate' | 'dateTime'. */
@Pipe({ name: 'localDate', pure: false })
export class LocalDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(
    value: string | null | undefined,
    format: 'mediumDate' | 'longDate' | 'dateTime' = 'mediumDate',
  ): string {
    if (!value) {
      return '';
    }
    const locale = this.language.current().locale;
    return format === 'dateTime'
      ? `${formatDate(value, 'mediumDate', locale)}, ${formatDate(value, 'shortTime', locale)}`
      : formatDate(value, format, locale);
  }
}

export const I18N_PIPES = [TranslatePipe, LocalizePipe, LocalDatePipe] as const;
