import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';

import { map, catchError, retry, timeout } from 'rxjs/operators';
import type { DoctorAvailability } from '../models/doctor-availability';
import type { UpdateAvailabilityRequest } from '../models/update-availability-request';
import { AvailabilityDay, AvailabilitySchedule } from '../models/availability-day';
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
   * Get a public doctor's availability by doctor id (patient view) - Legacy method
   * @deprecated Use getAvailabilityForDoctorSchedule instead
   */
  getAvailabilityForDoctorLegacy(doctorId: number): Observable<DoctorAvailability> {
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

  /**
   * Get all availability days for authenticated doctor (new hybrid approach)
   */
  getMyAvailabilityDays(): Observable<AvailabilityDay[]> {
    return this.http
      .get<AvailabilityDay[]>(`${this.apiUrl}/me/availability/days`)
      .pipe(timeout(this.REQUEST_TIMEOUT), retry(2), catchError(this.handleError));
  }

  /**
   * Get availability schedule for a specific doctor (for booking)
   */
  getAvailabilityForDoctor(doctorId: number): Observable<AvailabilitySchedule> {
    if (!doctorId || doctorId <= 0) {
      return throwError(() => new Error('Invalid doctor ID'));
    }

    return this.http
      .get<AvailabilitySchedule>(`${this.apiUrl}/${doctorId}/availability/schedule`)
      .pipe(timeout(this.REQUEST_TIMEOUT), retry(2), catchError(this.handleError));
  }

  /**
   * Save/update availability days (batch operation)
   * Falls back to legacy endpoint if new endpoint is not available
   */
  saveAvailabilityDays(days: AvailabilityDay[]): Observable<AvailabilityDay[]> {
    if (!days || days.length === 0) {
      return throwError(() => new Error('No availability days provided'));
    }

    // Validate all days
    for (const day of days) {
      if (!this.validateAvailabilityDay(day)) {
        return throwError(() => new Error(`Invalid availability for day ${day.dayOfWeek}`));
      }
    }

    // Remove doctorId from request body since endpoint is /me/availability/days
    // The backend should get doctorId from authentication token
    const daysWithoutDoctorId: Omit<AvailabilityDay, 'doctorId'>[] = days.map(
      ({ doctorId, ...day }) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _ = doctorId; // Acknowledge we're intentionally removing doctorId
        return day;
      }
    );
    const request: { days: Omit<AvailabilityDay, 'doctorId'>[] } = { days: daysWithoutDoctorId };

    console.log('Sending to new endpoint:', JSON.stringify(request, null, 2));
    console.log('Endpoint URL:', `${this.apiUrl}/me/availability/days`);

    // Try new endpoint first
    return this.http
      .post<AvailabilityDay[] | { days: AvailabilityDay[] } | AvailabilityDay>(
        `${this.apiUrl}/me/availability/days`,
        request
      )
      .pipe(
        timeout(this.REQUEST_TIMEOUT),
        map((response): AvailabilityDay[] => {
          // Normalize response to always be an array
          if (Array.isArray(response)) {
            return response;
          } else if (
            response &&
            typeof response === 'object' &&
            'days' in response &&
            Array.isArray((response as { days: AvailabilityDay[] }).days)
          ) {
            return (response as { days: AvailabilityDay[] }).days;
          } else if (response && typeof response === 'object' && 'dayOfWeek' in response) {
            // If it's a single object, wrap it in an array
            return [response as AvailabilityDay];
          }
          // Fallback: return empty array
          console.warn('Unexpected response format from backend:', response);
          return [];
        }),
        catchError((error: HttpErrorResponse) => {
          console.error('New endpoint error:', {
            status: error.status,
            statusText: error.statusText,
            error: error.error,
            url: error.url,
          });

          // If 404, try legacy endpoint as fallback
          if (error.status === 404) {
            console.warn('New endpoint not found, falling back to legacy endpoint');
            return this.saveAvailabilityDaysLegacy(days);
          }

          // If 400, the endpoint exists but format might be wrong
          // Extract error message first
          const errorMessage = this.extractErrorMessage(error);
          console.warn('400 error with wrapped format:', errorMessage);

          // The error message suggests the backend expects the array directly (not wrapped)
          // The "$" path error indicates it's trying to deserialize root as List<AvailabilityDayRequest>
          // Let's try the array format directly
          if (error.status === 400) {
            console.warn('Backend expects array directly. Trying array format (with doctorId)...');

            return this.http
              .post<AvailabilityDay[] | { days: AvailabilityDay[] } | AvailabilityDay>(
                `${this.apiUrl}/me/availability/days`,
                days
              )
              .pipe(
                timeout(this.REQUEST_TIMEOUT),
                map((response): AvailabilityDay[] => {
                  // Normalize response to always be an array
                  if (Array.isArray(response)) {
                    return response;
                  } else if (
                    response &&
                    typeof response === 'object' &&
                    'days' in response &&
                    Array.isArray((response as { days: AvailabilityDay[] }).days)
                  ) {
                    return (response as { days: AvailabilityDay[] }).days;
                  } else if (response && typeof response === 'object' && 'dayOfWeek' in response) {
                    // If it's a single object, wrap it in an array
                    return [response as AvailabilityDay];
                  }
                  // Fallback: return empty array
                  console.warn('Unexpected response format from backend:', response);
                  return [];
                }),
                catchError((arrayError: HttpErrorResponse) => {
                  const arrayErrorMessage = this.extractErrorMessage(arrayError);
                  console.error('Direct array format (with doctorId) failed:', arrayErrorMessage);
                  console.error('Full error response:', arrayError.error);

                  // Check if it's a database error (table doesn't exist)
                  // Check multiple possible locations for the error message
                  const errorText = JSON.stringify(arrayError.error || {});
                  const isDatabaseError =
                    arrayError.error?.error?.includes('Invalid object name') ||
                    arrayError.error?.message?.includes('Invalid object name') ||
                    arrayErrorMessage.includes('Invalid object name') ||
                    errorText.includes('Invalid object name');

                  if (isDatabaseError) {
                    // Database table doesn't exist - backend migration not run
                    // Fall back to legacy endpoint immediately
                    console.warn(
                      'Database table not found. The AvailabilityDays table may not exist yet.'
                    );
                    console.warn('Falling back to legacy endpoint...');
                    return this.saveAvailabilityDaysLegacy(days).pipe(
                      catchError((legacyError: HttpErrorResponse) => {
                        const legacyErrorMessage = this.extractErrorMessage(legacyError);
                        const finalError = new Error(
                          `Backend database error: The AvailabilityDays table does not exist. ` +
                            `Please run database migrations on the backend. Legacy endpoint also failed: ${legacyErrorMessage}`
                        );
                        return throwError(() => finalError);
                      })
                    );
                  }

                  // If that fails with 500, try without doctorId (backend might get it from auth token)
                  if (arrayError.status === 500 || arrayError.status === 400) {
                    console.warn('Trying direct array format (without doctorId)...');
                    const daysWithoutDoctorId = days.map(({ doctorId, ...day }) => {
                      // eslint-disable-next-line @typescript-eslint/no-unused-vars
                      const _ = doctorId; // Intentionally removing doctorId
                      return day;
                    });

                    return this.http
                      .post<AvailabilityDay[]>(
                        `${this.apiUrl}/me/availability/days`,
                        daysWithoutDoctorId
                      )
                      .pipe(
                        timeout(this.REQUEST_TIMEOUT),
                        catchError((arrayWithoutIdError: HttpErrorResponse) => {
                          const arrayWithoutIdErrorMessage =
                            this.extractErrorMessage(arrayWithoutIdError);
                          console.error(
                            'Direct array format (without doctorId) also failed:',
                            arrayWithoutIdErrorMessage
                          );

                          // If all formats fail, try legacy endpoint
                          console.warn('All new formats failed, falling back to legacy endpoint');
                          return this.saveAvailabilityDaysLegacy(days).pipe(
                            catchError(() => {
                              // If legacy also fails, show the most informative error
                              const finalError = new Error(
                                `Failed to save availability. Backend validation error: ${
                                  arrayWithoutIdErrorMessage ||
                                  arrayErrorMessage ||
                                  errorMessage ||
                                  'Unknown error'
                                }`
                              );
                              return throwError(() => finalError);
                            })
                          );
                        })
                      );
                  }
                  return this.handleError(arrayError);
                })
              );
          }

          return this.handleError(error);
        })
      );
  }

  /**
   * Legacy fallback: Convert AvailabilityDay[] to old format and use legacy endpoint
   * This is a temporary solution until the backend implements the new endpoint
   */
  private saveAvailabilityDaysLegacy(days: AvailabilityDay[]): Observable<AvailabilityDay[]> {
    // Group days by time settings (assuming same time for all selected days)
    if (days.length === 0) {
      return throwError(() => new Error('No days to save'));
    }

    // Use first day's settings as base (assuming all have same time/duration)
    const firstDay = days[0];
    const workingDays = days.map((d) => {
      const dayNames = [
        'SUNDAY',
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
      ];
      return dayNames[d.dayOfWeek];
    });

    // Ensure time format is correct (HH:mm, 24-hour format)
    let startTime = firstDay.startTime;
    let endTime = firstDay.endTime;

    // Convert 12-hour format to 24-hour if needed
    if (startTime.includes('AM') || startTime.includes('PM')) {
      startTime = this.convertTo24Hour(startTime);
    }
    if (endTime.includes('AM') || endTime.includes('PM')) {
      endTime = this.convertTo24Hour(endTime);
    }

    // Validate time format before sending
    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(startTime)) {
      return throwError(
        () => new Error(`Invalid start time format: ${startTime}. Expected HH:mm (24-hour format)`)
      );
    }
    if (!timeRegex.test(endTime)) {
      return throwError(
        () => new Error(`Invalid end time format: ${endTime}. Expected HH:mm (24-hour format)`)
      );
    }

    // Ensure workingDays is not empty
    if (workingDays.length === 0) {
      return throwError(() => new Error('No working days selected'));
    }

    // Ensure slotDuration is valid
    if (!firstDay.slotDuration || firstDay.slotDuration <= 0) {
      return throwError(() => new Error('Invalid slot duration'));
    }

    const legacyRequest: UpdateAvailabilityRequest = {
      workingDays: workingDays,
      startTime: startTime,
      endTime: endTime,
      slotDuration: firstDay.slotDuration,
      acceptBookings: firstDay.isActive,
    };

    console.log('Legacy fallback - sending request:', JSON.stringify(legacyRequest, null, 2));
    console.log('Legacy fallback - original days:', JSON.stringify(days, null, 2));

    return this.http.post<DoctorAvailability>(`${this.apiUrl}/me/availability`, legacyRequest).pipe(
      timeout(this.REQUEST_TIMEOUT),
      map((legacyResponse) => {
        console.log('Legacy endpoint response:', legacyResponse);
        // Convert legacy response back to AvailabilityDay[]
        const savedDays = days.map((day) => {
          const dayNames = [
            'SUNDAY',
            'MONDAY',
            'TUESDAY',
            'WEDNESDAY',
            'THURSDAY',
            'FRIDAY',
            'SATURDAY',
          ];
          const dayName = dayNames[day.dayOfWeek];
          // Check if this day is in the response
          if (legacyResponse.workingDays?.includes(dayName)) {
            return {
              ...day,
              id: legacyResponse.id ? parseInt(legacyResponse.id) : undefined,
            };
          }
          return day;
        });
        return savedDays;
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('Legacy endpoint error:', error);
        // Provide more specific error message
        if (error.status === 400) {
          const errorMsg =
            error.error?.message ||
            'Invalid request format. Please check that all fields are filled correctly.';
          return throwError(() => new Error(errorMsg));
        }
        return this.handleError(error);
      })
    );
  }

  /**
   * Convert 12-hour time format (HH:mm AM/PM) to 24-hour format (HH:mm)
   */
  private convertTo24Hour(time12h: string): string {
    const time = time12h.trim().toUpperCase();
    const isPM = time.includes('PM');
    const timeWithoutPeriod = time.replace(/\s*(AM|PM)\s*/i, '');

    const [hours, minutes] = timeWithoutPeriod.split(':').map(Number);
    let hours24 = hours;

    if (isPM && hours !== 12) {
      hours24 = hours + 12;
    } else if (!isPM && hours === 12) {
      hours24 = 0;
    }

    return `${String(hours24).padStart(2, '0')}:${String(minutes || 0).padStart(2, '0')}`;
  }

  /**
   * Update a single availability day
   */
  updateAvailabilityDay(dayId: number, day: Partial<AvailabilityDay>): Observable<AvailabilityDay> {
    if (!dayId || dayId <= 0) {
      return throwError(() => new Error('Invalid availability day ID'));
    }

    return this.http
      .put<AvailabilityDay>(`${this.apiUrl}/me/availability/days/${dayId}`, day)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  /**
   * Delete an availability day
   */
  deleteAvailabilityDay(dayId: number): Observable<void> {
    if (!dayId || dayId <= 0) {
      return throwError(() => new Error('Invalid availability day ID'));
    }

    return this.http
      .delete<void>(`${this.apiUrl}/me/availability/days/${dayId}`)
      .pipe(timeout(this.REQUEST_TIMEOUT), catchError(this.handleError));
  }

  private validateAvailabilityDay(day: AvailabilityDay): boolean {
    if (day.dayOfWeek < 0 || day.dayOfWeek > 6) return false;
    if (!day.startTime || !day.endTime) return false;
    if (!day.slotDuration || day.slotDuration <= 0) return false;

    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(day.startTime) || !timeRegex.test(day.endTime)) {
      return false;
    }

    const startMinutes = this.timeStringToMinutes(day.startTime);
    const endMinutes = this.timeStringToMinutes(day.endTime);

    return startMinutes < endMinutes && day.slotDuration <= endMinutes - startMinutes;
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

  /**
   * Extract error message from HTTP error response
   */
  private extractErrorMessage(error: HttpErrorResponse): string {
    if (error.error) {
      // Try different possible error message formats
      if (typeof error.error === 'string') {
        return error.error;
      }
      if (error.error.message) {
        return error.error.message;
      }
      if (error.error.error) {
        return error.error.error;
      }
      if (Array.isArray(error.error.errors)) {
        return error.error.errors.join(', ');
      }
      // If error.error is an object, try to stringify it
      if (typeof error.error === 'object') {
        try {
          const errorStr = JSON.stringify(error.error);
          if (errorStr !== '{}') {
            return errorStr;
          }
        } catch {
          // Ignore JSON stringify errors
        }
      }
    }
    return error.message || `HTTP ${error.status}: ${error.statusText}`;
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
          errorMessage = error.error?.message || 'Invalid request. Please check your input.';
          break;
        case 401:
          errorMessage = 'Unauthorized. Please login again.';
          break;
        case 403:
          errorMessage = 'Access denied.';
          break;
        case 404: {
          // More specific message for 404 errors
          const url = error.url || '';
          if (url.includes('/availability/days')) {
            errorMessage =
              'Backend endpoint not found. The /api/doctors/me/availability/days endpoint may not be implemented yet.';
          } else {
            errorMessage = error.error?.message || 'Availability not found.';
          }
          break;
        }
        case 409:
          errorMessage = error.error?.message || 'Conflict. Availability already exists.';
          break;
        case 500:
          // Try to extract more detailed error information
          if (error.error?.error) {
            errorMessage = error.error.error;
          } else if (error.error?.message) {
            errorMessage = error.error.message;
          } else {
            errorMessage = 'Server error. Please try again later.';
          }
          break;
        default:
          errorMessage = error.error?.message || `Error ${error.status}: ${error.message}`;
      }
    }

    console.error('AvailabilityService Error:', {
      status: error.status,
      message: errorMessage,
      url: error.url,
      error: error.error,
    });
    return throwError(() => new Error(errorMessage));
  }
}
