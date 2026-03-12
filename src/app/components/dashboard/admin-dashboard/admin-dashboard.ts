import {
  Component,
  inject,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import Keycloak from 'keycloak-js';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { FormsModule } from '@angular/forms';
import { DoctorService } from '../../../services/doctor-service';
import { Doctor } from '../../../models/doctor.model';
import { ProfileService } from '../../../services/profile-service';
import { Role } from '../../../models/roles.enum';
import { SlotConfigService } from '../../../services/slot-config.service';
import type { SlotConfig } from '../../../models/slot-config';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { GenericTableItem } from '../../shared/generic-table/generic-table';
import { Router } from '@angular/router';
import { ExceptionService } from '../../../services/exception.service';
import { AvailabilityException } from '../../../models/availability-exception';
import { MatDatepickerModule } from '@angular/material/datepicker';

@Component({
  selector: 'app-admin-dashboard',
  imports: [
    CommonModule,
    FormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatChipsModule,
    MatCheckboxModule,
    MatSnackBarModule,
    MatDatepickerModule,
  ],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboard implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly doctorService = inject(DoctorService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly profileService = inject(ProfileService);
  private readonly slotConfigService = inject(SlotConfigService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly exceptionService = inject(ExceptionService);

  doctors: Doctor[] = [];
  doctorData: GenericTableItem[] = [];
  loading = true;
  displayedColumns: string[] = [
    'username',
    'email',
    'specialty',
    'profileStatus',
    'status',
    'actions',
  ];
  slotConfigLoading = false;
  slotConfigSaving = false;
  slotConfig: SlotConfig | null = null;
  availableDurations: number[] = [15, 30, 45, 60];
  selectedDurations: number[] = [];
  pendingExceptions: AvailabilityException[] = [];
  allExceptions: AvailabilityException[] = [];
  exceptionsLoading = false;
  showAllExceptions = false;

  // Sync admin profile on dashboard load
  async ngOnInit() {
    await this.syncAdminProfile();
    this.loadDoctors();
    this.loadSlotConfig();
    this.loadPendingExceptions();
  }

  // Load pending exceptions
  loadPendingExceptions(): void {
    this.exceptionsLoading = true;
    this.exceptionService.getAllPendingExceptions().subscribe({
      next: (exceptions) => {
        this.pendingExceptions = exceptions;
        this.exceptionsLoading = false;
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error loading pending exceptions:', err);
        this.exceptionsLoading = false;
        // Don't show error if endpoint doesn't exist (404)
        if (!err.message.includes('404')) {
          this.snackBar.open('Failed to load exception requests', 'Close', { duration: 3000 });
        }
        this.cdr.markForCheck();
      },
    });
  }

  // Load all exceptions
  loadAllExceptions(): void {
    this.exceptionsLoading = true;
    this.exceptionService.getAllExceptions().subscribe({
      next: (exceptions) => {
        this.allExceptions = exceptions;
        this.exceptionsLoading = false;
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error loading all exceptions:', err);
        this.exceptionsLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  // Approve exception
  approveException(exception: AvailabilityException): void {
    if (!exception.id) {
      this.snackBar.open('Invalid exception ID', 'Close', { duration: 3000 });
      return;
    }

    this.exceptionService.approveException(exception.id).subscribe({
      next: () => {
        // Remove from pending list
        this.pendingExceptions = this.pendingExceptions.filter((e) => e.id !== exception.id);
        this.snackBar.open(`Exception approved for ${exception.doctorName || 'doctor'}`, 'Close', {
          duration: 3000,
        });
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error approving exception:', err);
        this.snackBar.open(`Failed to approve exception: ${err.message}`, 'Close', {
          duration: 3000,
        });
        this.cdr.markForCheck();
      },
    });
  }

  // Reject exception
  rejectException(exception: AvailabilityException): void {
    if (!exception.id) {
      this.snackBar.open('Invalid exception ID', 'Close', { duration: 3000 });
      return;
    }

    if (
      !confirm(
        `Are you sure you want to reject this exception?\n\nDoctor: ${
          exception.doctorName || 'Unknown'
        }\nType: ${exception.exceptionType}\nDate: ${exception.exceptionDate}`
      )
    ) {
      return;
    }

    this.exceptionService.rejectException(exception.id).subscribe({
      next: () => {
        // Remove from pending list
        this.pendingExceptions = this.pendingExceptions.filter((e) => e.id !== exception.id);
        this.snackBar.open(`Exception rejected for ${exception.doctorName || 'doctor'}`, 'Close', {
          duration: 3000,
        });
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error rejecting exception:', err);
        this.snackBar.open(`Failed to reject exception: ${err.message}`, 'Close', {
          duration: 3000,
        });
        this.cdr.markForCheck();
      },
    });
  }

  // Format date for display
  formatDateForDisplay(date: string): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  // Toggle view between pending and all exceptions
  toggleExceptionsView(): void {
    this.showAllExceptions = !this.showAllExceptions;
    if (this.showAllExceptions) {
      this.loadAllExceptions();
    } else {
      this.loadPendingExceptions();
    }
  }

  private async syncAdminProfile() {
    const profile = await this.keycloak.loadUserProfile();
    const keycloakId = this.keycloak.tokenParsed?.sub;

    if (keycloakId && profile.username && profile.email) {
      this.profileService
        .syncProfile({
          keycloakId,
          username: profile.username,
          email: profile.email,
          role: Role.Admin,
        })
        .subscribe({
          error: (err: Error) => console.error('Error syncing admin profile:', err),
        });
    }
  }
  isProfileComplete(doctor: Doctor): boolean {
    return this.profileService.isDoctorProfileComplete(doctor);
  }

  getProfileStatusLabel(doctor: Doctor): string {
    return this.isProfileComplete(doctor) ? 'Complete' : 'Incomplete';
  }

  // Extract display name from username
  getDoctorName(doctor: Doctor): string {
    if (doctor.username) {
      const displayName = doctor.username.includes('@')
        ? doctor.username.split('@')[0]
        : doctor.username;
      return `Dr. ${displayName}`;
    }
    return 'Doctor';
  }

  //  get status class
  getStatusClass(status: string | number | undefined): string {
    let statusText = status;

    if (status === 1) statusText = 'approved';
    if (status === 2) statusText = 'pending';
    if (status === 3) statusText = 'rejected';

    return `status-${statusText || 'pending'}`;
  }

  loadDoctors() {
    this.doctorService.getAllDoctorsForAdmin().subscribe({
      next: (doctors) => {
        this.doctors = doctors;
        this.doctorData = this.mapToTable(doctors);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error loading doctors:', err);
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  loadSlotConfig(): void {
    this.slotConfigLoading = true;
    this.slotConfigService.getSlotConfig().subscribe({
      next: (config) => {
        this.slotConfig = config;
        this.selectedDurations =
          config.allowedDurations && config.allowedDurations.length > 0
            ? [...config.allowedDurations]
            : [30];
        this.slotConfigLoading = false;
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error loading slot config:', err);
        this.selectedDurations = [30];
        this.slotConfigLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  toggleDuration(duration: number, checked: boolean): void {
    this.selectedDurations = checked
      ? [...new Set([...this.selectedDurations, duration])].sort((a, b) => a - b)
      : this.selectedDurations.filter((d) => d !== duration);
  }

  saveSlotConfig(): void {
    if (this.selectedDurations.length === 0) {
      this.snackBar.open('Select at least one slot duration', 'Close', { duration: 3000 });
      return;
    }

    this.slotConfigSaving = true;
    const payload: SlotConfig = {
      id: this.slotConfig?.id || '',
      allowedDurations: [...this.selectedDurations],
      ...(this.slotConfig?.createdAt && { createdAt: this.slotConfig.createdAt }),
      ...(this.slotConfig?.updatedAt && { updatedAt: this.slotConfig.updatedAt }),
    };

    this.slotConfigService.updateSlotConfig(payload).subscribe({
      next: (config) => {
        this.slotConfig = config;
        this.slotConfigSaving = false;
        this.snackBar.open('Slot configuration updated', 'Close', { duration: 2500 });
        this.cdr.markForCheck();
      },
      error: (err: Error) => {
        console.error('Error updating slot config:', err);
        this.slotConfigSaving = false;
        this.snackBar.open('Failed to save slot configuration', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      },
    });
  }

  approveDoctor(doctor: Doctor) {
    if (!doctor.id) {
      console.error(' Doctor ID missing');
      return;
    }
    if (!this.isProfileComplete(doctor)) {
      this.snackBar.open('Cannot approve doctor with incomplete profile', 'Close', {
        duration: 3000,
      });
      return;
    }
    this.doctorService.approveDoctor(doctor.id).subscribe({
      next: (updatedDoctor: Doctor) => {
        console.log(' Doctor approved successfully:', updatedDoctor);
        const index = this.doctors.findIndex((d) => d.id === doctor.id);
        if (index !== -1) {
          this.doctors[index] = { ...this.doctors[index], status: 'Approved' };
          this.doctors = [...this.doctors];
          this.cdr.markForCheck();
        }
      },
      error: (err: Error) => {
        console.error(' Error approving doctor:', err);
      },
    });
  }

  rejectDoctor(doctor: Doctor) {
    if (!doctor.id) {
      console.error(' Doctor ID missing');
      return;
    }

    console.log(' Rejecting doctor:', doctor);
    this.doctorService.rejectDoctor(doctor.id).subscribe({
      next: (updatedDoctor: Doctor) => {
        console.log('Doctor rejected:', updatedDoctor);

        const index = this.doctors.findIndex((d) => d.id === doctor.id);
        if (index !== -1) {
          this.doctors[index] = { ...this.doctors[index], status: 'Declined' };
          this.doctors = [...this.doctors];
          this.cdr.markForCheck();
        }
      },
      error: (err: Error) => {
        console.error(' Error rejecting doctor:', err);
      },
    });
  }

  async logout() {
    await this.keycloak.logout({
      redirectUri: window.location.origin,
    });
  }

  private mapToTable(doctors: Doctor[]): GenericTableItem[] {
    return doctors.map((d) => ({
      name: d.username ?? 'Doctor',
      email: d.email,
      specialization: d.specialty ?? 'General Practice',
      date: new Date(),
      status:
        d.status === 'Approved' ? 'Confirmed' : d.status === 'Declined' ? 'Cancelled' : 'Pending',
      imageUrl: d.imageUrl,
    }));
  }

  handleAction(event: { action: string; row: GenericTableItem }) {
    // simple dispatch: approve/reject based on action name
    const doctor = this.doctors.find(
      (d) => d.email === event.row.email || d.username === event.row.name
    );
    if (!doctor) {
      return;
    }
    if (event.action === 'approve') {
      this.approveDoctor(doctor);
    } else if (event.action === 'reject') {
      this.rejectDoctor(doctor);
    }
  }

  goBack() {
    this.router.navigate(['/']);
  }
}
