import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, timeout, retry, map } from 'rxjs/operators';
import {
  AvailabilityException,
  CreateExceptionRequest,
  UpdateExceptionRequest,
  CreateExceptionRangeRequest,
} from '../models/availability-exception';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ExceptionService {
  private readonly http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api/doctors`;
  private readonly REQUEST_TIMEOUT = 10000;

  /**
   * Get all exceptions for authenticated doctor
   */
  getMyExceptions(): Observable<AvailabilityException[]> {
    return this.http
      .get<AvailabilityException[]>(`${this.apiUrl}/me/availability/exceptions`)
      .pipe(timeout(this.REQUEST_TIMEOUT), retry(2), catchError(this.handleError));
  }

  /**
   * Get approved exceptions for a doctor (for booking validation)
   */
  getDoctorExceptions(doctorId: number): Observable<AvailabilityException[]> {
    if (!doctorId || doctorId <= 0) {
      return throwError(() => new Error('Invalid doctor ID'));
    }

    return this.http
      .get<AvailabilityException[]>(`${this.apiUrl}/${doctorId}/availability/exceptions`)
      .pipe(
        timeout(this.REQUEST_TIMEOUT),
        retry(2),
        // Filter to only approved exceptions
        map((exceptions) => exceptions.filter((e) => e.status === 'Approved')),
        catchError(this.handleError)
      );
  }

  /**
   * Create exception (single date)
   */
  createException(request: CreateExceptionRequest): Observable<AvailabilityException> {
    if (!this.validateExceptionRequest(request)) {
      return throwError(() => new Error('Invalid exception data'));
    }

    return this.http
      .post<AvailabilityException>(`${this.apiUrl}/me/availability/exceptions`, request)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Create exception range (multiple dates)
   */
  createExceptionRange(request: CreateExceptionRangeRequest): Observable<AvailabilityException[]> {
    if (!this.validateExceptionRangeRequest(request)) {
      return throwError(() => new Error('Invalid exception range data'));
    }

    return this.http
      .post<AvailabilityException[]>(`${this.apiUrl}/me/availability/exceptions/range`, request)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Update exception
   */
  updateException(
    exceptionId: number,
    request: UpdateExceptionRequest
  ): Observable<AvailabilityException> {
    if (!exceptionId || exceptionId <= 0) {
      return throwError(() => new Error('Invalid exception ID'));
    }

    return this.http
      .put<AvailabilityException>(
        `${this.apiUrl}/me/availability/exceptions/${exceptionId}`,
        request
      )
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Delete exception
   */
  deleteException(exceptionId: number): Observable<void> {
    if (!exceptionId || exceptionId <= 0) {
      return throwError(() => new Error('Invalid exception ID'));
    }

    return this.http
      .delete<void>(`${this.apiUrl}/me/availability/exceptions/${exceptionId}`)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Check if date is on exception (leave/unavailable)
   */
  isDateOnException(exceptions: AvailabilityException[], date: string): boolean {
    if (!exceptions || exceptions.length === 0) {
      return false;
    }

    const approvedExceptions = exceptions.filter((e) => e.status === 'Approved' && !e.isAvailable);

    if (approvedExceptions.length === 0) {
      return false;
    }

    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);

    return approvedExceptions.some((exception) => {
      const exceptionDate = new Date(exception.exceptionDate);
      exceptionDate.setHours(0, 0, 0, 0);
      return checkDate.getTime() === exceptionDate.getTime();
    });
  }

  /**
   * Admin: Get all pending exceptions
   */
  getAllPendingExceptions(): Observable<AvailabilityException[]> {
    return this.http
      .get<AvailabilityException[]>(`${this.apiUrl}/admin/availability/exceptions/pending`)
      .pipe(timeout(this.REQUEST_TIMEOUT), retry(2), catchError(this.handleError));
  }

  /**
   * Admin: Get all exceptions
   */
  getAllExceptions(): Observable<AvailabilityException[]> {
    return this.http
      .get<AvailabilityException[]>(`${this.apiUrl}/admin/availability/exceptions`)
      .pipe(timeout(this.REQUEST_TIMEOUT), retry(2), catchError(this.handleError));
  }

  /**
   * Admin: Approve exception
   */
  approveException(exceptionId: number): Observable<AvailabilityException> {
    if (!exceptionId || exceptionId <= 0) {
      return throwError(() => new Error('Invalid exception ID'));
    }

    return this.http
      .put<AvailabilityException>(
        `${this.apiUrl}/admin/availability/exceptions/${exceptionId}/approve`,
        {}
      )
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Admin: Reject exception
   */
  rejectException(exceptionId: number): Observable<AvailabilityException> {
    if (!exceptionId || exceptionId <= 0) {
      return throwError(() => new Error('Invalid exception ID'));
    }

    return this.http
      .put<AvailabilityException>(
        `${this.apiUrl}/admin/availability/exceptions/${exceptionId}/reject`,
        {}
      )
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  private validateExceptionRequest(
    request: CreateExceptionRequest | UpdateExceptionRequest
  ): boolean {
    if (!request) return false;

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    if (request.exceptionDate && !dateRegex.test(request.exceptionDate)) {
      return false;
    }

    return true;
  }

  private validateExceptionRangeRequest(request: CreateExceptionRangeRequest): boolean {
    if (!request) return false;

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    if (!dateRegex.test(request.startDate) || !dateRegex.test(request.endDate)) {
      return false;
    }

    const start = new Date(request.startDate);
    const end = new Date(request.endDate);
    return start <= end;
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';

    if (error.error instanceof ErrorEvent) {
      errorMessage = `Client Error: ${error.error.message}`;
    } else {
      switch (error.status) {
        case 400:
          errorMessage = 'Invalid request. Please check your input.';
          break;
        case 401:
          errorMessage = 'Unauthorized. Please login again.';
          break;
        case 403:
          errorMessage = 'Access denied.';
          break;
        case 404:
          errorMessage = 'Exception not found.';
          break;
        case 409:
          errorMessage = 'Conflict. Exception overlaps with existing exception.';
          break;
        case 500:
          errorMessage = 'Server error. Please try again later.';
          break;
        default:
          errorMessage = `Error ${error.status}: ${error.message}`;
      }
    }

    console.error('ExceptionService Error:', errorMessage, error);
    return throwError(() => new Error(errorMessage));
  }
}
