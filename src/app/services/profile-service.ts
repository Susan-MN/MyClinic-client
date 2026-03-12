import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';
import { SyncProfileRequest } from '../models/syncProfileRequest.model';
import { Observable } from 'rxjs';
import { Doctor } from '../models/doctor.model';
import { Patient } from '../models/patient.model';

@Injectable({
  providedIn: 'root',
})
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  /**
   * Synchronize the authenticated user's profile and role with the backend.
   * @param request Fully-typed profile payload containing role information.
   * @returns Observable that completes when the profile sync is successful.
   */
  syncProfile(request: SyncProfileRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/api/profile/sync`, request);
  }

  /**
   * Get authenticated user's profile from database
   * @returns Observable that emits an object containing role and status
   */
  getMyProfile(): Observable<{ role: string; status?: string; profileComplete: boolean }> {
    return this.http.get<{ role: string; status?: string; profileComplete: boolean }>(
      `${this.baseUrl}/api/profile/me`
    );
  }
  /**
   * Check if doctor profile is complete
   * Required fields: specialty
   */
  isDoctorProfileComplete(doctor: Doctor): boolean {
    return !!(doctor && doctor.specialty && doctor.specialty.trim().length > 0);
  }
  /**
   * Check if patient profile is complete (optional, always returns true)
   */
  isPatientProfileComplete(patient: Patient): boolean {
    // Patient profile completion is optional
    console.log('patient', patient);
    return true;
  }
  /**
   * Get doctor profile for completion check
   */
  getDoctorProfileForCheck(): Observable<Doctor> {
    return this.http.get<Doctor>(`${this.baseUrl}/api/doctors/me`);
  }
}
