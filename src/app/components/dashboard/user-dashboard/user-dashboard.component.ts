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

  loadAppointments() {
    this.appointmentService.getMyAppointments().subscribe({
      next: (appointments) => {
        this.appointments = appointments;
      },
      error: (err) => {
        console.error('Error loading appointments:', err);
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
          date: doc.createdAt || new Date().toISOString(),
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
}
