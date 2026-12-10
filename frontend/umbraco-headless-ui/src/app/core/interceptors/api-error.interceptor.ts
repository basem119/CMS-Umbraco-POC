import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiError } from '../models/content.model';
import { LanguageService } from '../i18n/language.service';

/**
 * Centralised HTTP error handling for Delivery API calls:
 * converts HttpErrorResponse into a typed ApiError with a user-friendly message.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.umbraco.apiBaseUrl)) {
    return next(req);
  }

  const language = inject(LanguageService);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      const apiError: ApiError = {
        status: error.status,
        message: messageFor(language, error.status),
        url: error.url ?? req.urlWithParams,
      };
      console.error('[Umbraco API]', apiError.status, apiError.url, error.error);
      return throwError(() => apiError);
    }),
  );
};

function messageFor(language: LanguageService, status: number): string {
  switch (true) {
    case status === 0:
      return language.t('error.unreachable', { url: environment.umbraco.apiBaseUrl });
    case status === 404:
      return language.t('error.notFound');
    case status === 400:
      return language.t('error.badRequest');
    case status === 401 || status === 403:
      return language.t('error.forbidden');
    case status >= 500:
      return language.t('error.server');
    default:
      return language.t('error.unexpected', { status });
  }
}

export function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'status' in value && 'message' in value;
}
