import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../environments/environment';
import { Patient } from '../models/patient.model';

@Injectable({
  providedIn: 'root',
})
export class PatientService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  /**
   * Get current patient's profile
   */
  getMyProfile(): Observable<Patient> {
    return this.http
      .get<Patient>(`${this.baseUrl}/api/patients/me`)
      .pipe(catchError(this.handleError));
  }

  /**
   * Update current patient's profile
   */
  updateMyProfile(profile: Partial<Patient>): Observable<Patient> {
    return this.http
      .put<Patient>(`${this.baseUrl}/api/patients/me`, profile)
      .pipe(catchError(this.handleError));
  }

  /**
   * Check if patient profile is complete
   */
  isProfileComplete(profile: Patient): boolean {
    // Profile completion is optional for patients
    console.log(profile);
    return true;
  }

  private handleError(error: HttpErrorResponse) {
    console.error('PatientService API Error:', error);
    let errorMessage = 'An error occurred';

    if (error.error instanceof ErrorEvent) {
      errorMessage = `Client Error: ${error.error.message}`;
    } else {
      errorMessage = `Server Error: ${error.status} - ${error.message}`;
    }

    return throwError(() => new Error(errorMessage));
  }
}
