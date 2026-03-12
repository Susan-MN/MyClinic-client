import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';

/**
 * Handles errors from HTTP requests
 */
export function errorInterceptor(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> {
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        // Skip logging 404 errors for optional endpoints (appointments check by doctor/date)
        const isOptionalAppointmentsEndpoint =
          req.url.includes('/doctors/') &&
          req.url.includes('/appointments') &&
          req.url.includes('date=') &&
          error.status === 404;

        if (!isOptionalAppointmentsEndpoint) {
          console.error('API Error:', error.status, error.message);
        }

        const isProfileEndpoint = req.url.includes('/api/profile/me');
        if ((error.status === 401 || error.status === 403) && !isProfileEndpoint) {
          const currentUrl = router.url;
          if (currentUrl !== '/' && !currentUrl.includes('login')) {
            router.navigate(['/']);
            router.navigate(['/']);
          }
        }
      }
      return throwError(() => error);
    })
  );
}
