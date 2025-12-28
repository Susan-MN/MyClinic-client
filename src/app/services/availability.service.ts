import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import type { DoctorAvailability } from '../models/doctor-availability';
import type { UpdateAvailabilityRequest } from '../models/update-availability-request';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AvailabilityService {
  private readonly http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api/doctors`;

  /**
   * Get the authenticated doctor's availability schedule
   */
  getMyAvailability(): Observable<DoctorAvailability> {
    return this.http.get<DoctorAvailability>(`${this.apiUrl}/me/availability`);
  }

  /**
   * Get all availability entries for the authenticated doctor
   */
  getAllMyAvailability(): Observable<DoctorAvailability[]> {
    return this.http
      .get<DoctorAvailability>(`${this.apiUrl}/me/availability`)
      .pipe(map((availability) => (availability ? [availability] : [])));
  }

  /**
   * Get a public doctor's availability by doctor id (patient view)
   */
  getAvailabilityForDoctor(doctorId: number): Observable<DoctorAvailability> {
    return this.http.get<DoctorAvailability>(`${this.apiUrl}/${doctorId}/availability`);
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
    return this.upsertAvailability(data);
  }
  /**
   * Update an existing availability entry
   */
  updateAvailability(id: string, data: UpdateAvailabilityRequest): Observable<DoctorAvailability> {
    return this.upsertAvailability(data);
  }

  /**
   * Delete an availability entry
   */
  deleteAvailability(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/me/availability/${id}`).pipe(
      catchError(() => {
        // If endpoint doesn't exist, return empty observable
        return of(void 0);
      })
    );
  }
}
