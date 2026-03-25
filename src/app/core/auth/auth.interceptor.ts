import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GlobalErrorService } from '../http/global-error.service';
import { getApiErrorMessage } from '../http/api-error.utils';
import { AuthService } from './auth.service';

const REFRESH_ATTEMPTED = new HttpContextToken<boolean>(() => false);
const AUTH_ENDPOINT_REGEX = /\/auth\/(login|register|refresh|logout)$/i;

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const globalErrorService = inject(GlobalErrorService);

  const isApiRequest = request.url.startsWith(environment.apiBaseUrl);
  const isAuthEndpoint = isApiRequest && AUTH_ENDPOINT_REGEX.test(request.url);

  let outgoingRequest = request;
  if (isApiRequest) {
    outgoingRequest = outgoingRequest.clone({ withCredentials: true });
  }

  const accessToken = authService.getAccessToken();
  if (isApiRequest && accessToken && !isAuthEndpoint) {
    outgoingRequest = outgoingRequest.clone({
      setHeaders: {
        Authorization: `Bearer ${accessToken}`
      }
    });
  }

  return next(outgoingRequest).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || !isApiRequest) {
        return throwError(() => error);
      }

      const shouldAttemptRefresh =
        error.status === 401 &&
        !isAuthEndpoint &&
        !outgoingRequest.context.get(REFRESH_ATTEMPTED);

      if (shouldAttemptRefresh) {
        return authService.refresh().pipe(
          switchMap(() => {
            const refreshedToken = authService.getAccessToken();
            if (!refreshedToken) {
              authService.clearSession();
              void router.navigate(['/login'], {
                queryParams: { mode: 'login', reason: 'sessionExpired' }
              });
              return throwError(() => error);
            }

            const retryRequest = outgoingRequest.clone({
              setHeaders: { Authorization: `Bearer ${refreshedToken}` },
              context: outgoingRequest.context.set(REFRESH_ATTEMPTED, true)
            });
            return next(retryRequest);
          }),
          catchError((refreshError: unknown) => {
            authService.clearSession();
            void router.navigate(['/login'], {
              queryParams: { mode: 'login', reason: 'sessionExpired' }
            });
            return throwError(() => refreshError);
          })
        );
      }

      if (error.status >= 400 && error.status < 500 && error.status !== 401) {
        globalErrorService.setMessage(
          getApiErrorMessage(error, 'Request failed. Please verify your input and try again.')
        );
      } else if (error.status >= 500) {
        globalErrorService.setMessage('Server is temporarily unavailable. Please try again shortly.');
      }

      return throwError(() => error);
    })
  );
};
