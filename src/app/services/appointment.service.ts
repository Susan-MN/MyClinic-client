import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import type { AppointmentSlot } from '../models/appointment-slot';
import type { Appointment } from '../models/appointment';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AppointmentService {
  private readonly http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/api`;

  /**
   * Get available slots for a specific doctor on a specific date
   * @param doctorId
   * @param date
   */
  getAvailableSlots(doctorId: number, date: string): Observable<AppointmentSlot[]> {
    return this.http.get<AppointmentSlot[]>(`${this.apiUrl}/doctors/${doctorId}/slots`, {
      params: { date },
    });
  }

  /**
   * Book an appointment by slot ID
   * @param slotId
   */
  bookAppointment(slotId: string): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.apiUrl}/appointments`, { slotId });
  }

  /**
   * Book an appointment by slot data (for dynamically generated slots without ID)
   * @param slot
   */
  bookAppointmentBySlot(doctorId: number, slot: AppointmentSlot): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.apiUrl}/appointments`, {
      doctorId,
      slotId: slot.id ?? null,
      appointmentDate: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
  }

  /**
   * Get all appointments for the current patient
   */
  getMyAppointments(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${this.apiUrl}/appointments/my`);
  }

  /**
   * Get all appointments for the current doctor
   */
  getDoctorAppointments(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${this.apiUrl}/doctors/me/appointments`);
  }

  /**
   * Get appointments for a specific doctor on a specific date
   * @param doctorId
   * @param date
   */
  getAppointmentsForDoctorOnDate(doctorId: number, date: string): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${this.apiUrl}/doctors/${doctorId}/appointments`, {
      params: { date },
    });
  }

  /**
   * Cancel an appointment
   * @param id
   */
  cancelAppointment(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/appointments/${id}/cancel`);
  }
}
