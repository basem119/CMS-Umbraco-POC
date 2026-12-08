import { Observable, OperatorFunction, catchError, map, of, startWith } from 'rxjs';
import { ApiError } from '../models/content.model';
import { isApiError } from '../interceptors/api-error.interceptor';

/** Loading / success / error state of an asynchronous request, for templates. */
export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: ApiError };

/** Wraps a request so it emits `loading` first, then `success` or `error` (never throws). */
export function withLoadState<T>(): OperatorFunction<T, LoadState<T>> {
  return (source: Observable<T>) =>
    source.pipe(
      map((data): LoadState<T> => ({ status: 'success', data })),
      startWith<LoadState<T>>({ status: 'loading' }),
      catchError((error: unknown) =>
        of<LoadState<T>>({
          status: 'error',
          error: isApiError(error) ? error : { status: -1, message: 'Something went wrong.', url: null },
        }),
      ),
    );
}
