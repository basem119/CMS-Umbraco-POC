import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { LanguageService } from '../i18n/language.service';

/**
 * Asks the Delivery API for content in the current language: Umbraco returns the variant of that
 * culture (Accept-Language: "en-US" / "ar"). Invariant content is the same in every language.
 */
export const languageInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.umbraco.apiBaseUrl) || req.headers.has('Accept-Language')) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { 'Accept-Language': inject(LanguageService).culture() } }));
};
