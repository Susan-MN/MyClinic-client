import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';

import { map, catchError, retry, timeout } from 'rxjs/operators';
import type { DoctorAvailability } from '../models/doctor-availability';
import type { UpdateAvailabilityRequest } from '../models/update-availability-request';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AvailabilityService {
  private readonly http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api/doctors`;
  private readonly REQUEST_TIMEOUT = 10000;
  /**
   * Get the authenticated doctor's availability schedule
   */
  getMyAvailability(): Observable<DoctorAvailability> {
    return this.http.get<DoctorAvailability>(`${this.apiUrl}/me/availability`).pipe(
      timeout(this.REQUEST_TIMEOUT),
      retry(2), // Retry twice on failure
      catchError(this.handleError)
    );
  }

  /**
   * Get all availability entries for the authenticated doctor
   */
  getAllMyAvailability(): Observable<DoctorAvailability[]> {
    return this.http.get<DoctorAvailability>(`${this.apiUrl}/me/availability`).pipe(
      timeout(this.REQUEST_TIMEOUT),
      retry(2),
      map((availability) => (availability ? [availability] : [])),
      catchError(this.handleError)
    );
  }

  /**
   * Get a public doctor's availability by doctor id (patient view)
   */
  getAvailabilityForDoctor(doctorId: number): Observable<DoctorAvailability> {
    if (!doctorId || doctorId <= 0) {
      return throwError(() => new Error('Invalid doctor ID'));
    }

    return this.http
      .get<DoctorAvailability>(`${this.apiUrl}/${doctorId}/availability`)
      .pipe(timeout(this.REQUEST_TIMEOUT), retry(2), catchError(this.handleError));
  }
  /**
   * Upsert the doctor's availability schedule
   */
  upsertAvailability(data: UpdateAvailabilityRequest): Observable<DoctorAvailability> {
    return this.http.post<DoctorAvailability>(`${this.apiUrl}/me/availability`, data);
  }

  /**
   * Create a new availability entry
   */
  createAvailability(data: UpdateAvailabilityRequest): Observable<DoctorAvailability> {
    // Validate request before sending
    if (!this.validateAvailabilityRequest(data)) {
      return throwError(() => new Error('Invalid availability data'));
    }

    return this.http
      .post<DoctorAvailability>(`${this.apiUrl}/me/availability`, data)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }
  /**
   * Update an existing availability entry
   */
  updateAvailability(id: string, data: UpdateAvailabilityRequest): Observable<DoctorAvailability> {
    if (!id || id.trim() === '') {
      return throwError(() => new Error('Invalid availability ID'));
    }

    if (!this.validateAvailabilityRequest(data)) {
      return throwError(() => new Error('Invalid availability data'));
    }

    return this.http
      .put<DoctorAvailability>(`${this.apiUrl}/me/availability/${id}`, data)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Delete an availability entry
   */
  deleteAvailability(id: string): Observable<void> {
    if (!id || id.trim() === '') {
      return throwError(() => new Error('Invalid availability ID'));
    }

    return this.http
      .delete<void>(`${this.apiUrl}/me/availability/${id}`)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }
  private validateAvailabilityRequest(data: UpdateAvailabilityRequest): boolean {
    if (!data) return false;
    if (!data.workingDays || data.workingDays.length === 0) return false;
    if (!data.startTime || !data.endTime) return false;
    if (!data.slotDuration || data.slotDuration <= 0) return false;

    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(data.startTime) || !timeRegex.test(data.endTime)) {
      return false;
    }

    const startMinutes = this.timeStringToMinutes(data.startTime);
    const endMinutes = this.timeStringToMinutes(data.endTime);

    return startMinutes < endMinutes && data.slotDuration <= endMinutes - startMinutes;
  }

  private timeStringToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';

    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Client Error: ${error.error.message}`;
    } else {
      // Server-side error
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
          errorMessage = 'Availability not found.';
          break;
        case 409:
          errorMessage = 'Conflict. Availability already exists.';
          break;
        case 500:
          errorMessage = 'Server error. Please try again later.';
          break;
        default:
          errorMessage = `Error ${error.status}: ${error.message}`;
      }
    }

    console.error('AvailabilityService Error:', errorMessage, error);
    return throwError(() => new Error(errorMessage));
  }
}
