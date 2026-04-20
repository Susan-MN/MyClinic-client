import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GenericTable } from '../../shared/generic-table/generic-table';
import type { GenericTableItem } from '../../shared/generic-table/generic-table';
import Keycloak from 'keycloak-js';
import { DoctorService } from '../../../services/doctor-service';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PatientService } from '../../../services/patient-service';
import { AppointmentService } from '../../../services/appointment.service';
import { Patient } from '../../../models/patient.model';
import { Appointment } from '../../../models/appointment';
import { RoutePaths } from '../../../constants/routes';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PaymentService } from '../../../services/payment.service';
import {
  PENDING_PAYMENT_APPOINTMENT_KEY,
  parseAppointmentNumericId,
  type PaymentStatusResponse,
} from '../../../models/payment';
import type { AppointmentPaymentRow } from '../../../models/appointment-payment-row';


@Component({
  selector: 'app-user-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    GenericTable,
    MatToolbarModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './user-dashboard.component.html',
  styleUrls: ['./user-dashboard.component.scss'],
})


export class UserDashboardComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly doctorService = inject(DoctorService);
  private readonly patientService = inject(PatientService);
  private readonly appointmentService = inject(AppointmentService);
  private readonly router = inject(Router);
  private readonly paymentService = inject(PaymentService);
  private readonly snackBar = inject(MatSnackBar);

  appointmentRows: AppointmentPaymentRow[] = [];
  appointmentsLoading = false;

  userData: GenericTableItem[] = [];
  loading = true;

  patientProfile: Patient | null = null;
  appointments: Appointment[] = [];
  showProfileSection = false;

  ngOnInit() {
    this.loadDoctors();
    this.loadPatientProfile();
    this.loadAppointments();
  }

  loadPatientProfile() {
    this.patientService.getMyProfile().subscribe({
      next: (profile) => {
        this.patientProfile = profile;
        this.showProfileSection = true;
      },
      error: (err) => {
        // Profile might not exist, that's okay
        console.log('Patient profile not found or error:', err);
      },
    });
  }

  // loadAppointments() {
  //   this.appointmentService.getMyAppointments().subscribe({
  //     next: (appointments) => {
  //       this.appointments = appointments;
  //     },
  //     error: (err) => {
  //       console.error('Error loading appointments:', err);
  //     },
  //   });
  // }
  loadAppointments(): void {
    this.appointmentsLoading = true;
    this.appointmentService
      .getMyAppointments()
      .pipe(
        switchMap((appointments) => {
          if (appointments.length === 0) {
            return of<AppointmentPaymentRow[]>([]);
          }
          return forkJoin(
            appointments.map((apt) => {
              const n = parseAppointmentNumericId(apt.id);
              if (n == null) {
                return of<AppointmentPaymentRow>({
                  appointment: apt,
                  payment: undefined,
                  numericId: null,
                });
              }
              return this.paymentService.getPaymentStatus(n).pipe(
                map((payment) => ({ appointment: apt, payment, numericId: n })),
                catchError(() =>
                  of<AppointmentPaymentRow>({ appointment: apt, payment: undefined, numericId: n })
                )
              );
            })
          );
        })
      )
      .subscribe({
        next: (rows) => {
          this.appointmentRows = rows;
          this.appointmentsLoading = false;
        },
        error: (err) => {
          console.error('Error loading appointments:', err);
          this.appointmentsLoading = false;
        },
      });
  }
  navigateToProfileCompletion() {
    this.router.navigate([`/${RoutePaths.PatientProfileCompletion}`]);
  }

  loadDoctors() {
    this.doctorService.getApprovedDoctors().subscribe({
      next: (doctors) => {
        console.log('Approved doctors loaded for patient:', doctors);
        this.userData = doctors.map((doc) => ({
          name: doc.username || 'Doctor',
          email: doc.email,
          specialization: doc.specialty || 'General Practice',
          date: new Date().toISOString(),
          imageUrl: doc.imageUrl || 'assets/doctors/default.jpg',
          status: 'Confirmed' as 'Confirmed' | 'Pending' | 'Cancelled',
        }));
        this.loading = false;
      },
      error: (err) => {
        console.error(' Error loading doctors:', err);
        this.loading = false;
      },
    });
  }

  async logout() {
    await this.keycloak.logout({
      redirectUri: window.location.origin,
    });
  }

  isPayable(payment?: PaymentStatusResponse): boolean {
    if (!payment) return true;
    return payment.paymentStatus?.toLowerCase() !== 'paid';
  }

  startCheckout(numericId: number): void {
    sessionStorage.setItem(PENDING_PAYMENT_APPOINTMENT_KEY, String(numericId));
    this.paymentService.createCheckoutSession(numericId).subscribe({
      next: (r) => {
        window.location.href = r.checkoutUrl;
      },
      error: () => {
        sessionStorage.removeItem(PENDING_PAYMENT_APPOINTMENT_KEY);
        this.snackBar.open('Could not start payment', 'Close', { duration: 5000 });
      },
    });
  }
}
