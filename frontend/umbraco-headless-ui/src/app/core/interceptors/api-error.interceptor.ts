import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiError } from '../models/content.model';

/**
 * Centralised HTTP error handling for Delivery API calls:
 * converts HttpErrorResponse into a typed ApiError with a user-friendly message.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.umbraco.apiBaseUrl)) {
    return next(req);
  }

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      const apiError: ApiError = {
        status: error.status,
        message: messageFor(error.status),
        url: error.url ?? req.urlWithParams,
      };
      console.error('[Umbraco API]', apiError.status, apiError.url, error.error);
      return throwError(() => apiError);
    }),
  );
};

function messageFor(status: number): string {
  switch (true) {
    case status === 0:
      return `Cannot reach the Umbraco Content Delivery API at ${environment.umbraco.apiBaseUrl}. Is the backend running?`;
    case status === 404:
      return 'This content does not exist or has not been published.';
    case status === 400:
      return 'The CMS rejected the request (invalid query).';
    case status === 401 || status === 403:
      return 'The Content Delivery API is not publicly accessible.';
    case status >= 500:
      return 'The CMS returned a server error. Please try again later.';
    default:
      return `Unexpected response from the CMS (HTTP ${status}).`;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return typeof value === 'object' && value !== null && 'status' in value && 'message' in value;
}
