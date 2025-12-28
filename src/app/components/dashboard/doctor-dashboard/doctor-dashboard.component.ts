import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import Keycloak from 'keycloak-js';
import { DoctorService } from '../../../services/doctor-service';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ProfileService } from '../../../services/profile-service';
import { RoutePaths } from '../../../constants/routes';
import { Doctor } from '../../../models/doctor.model';
import type { DoctorAvailability } from '../../../models/doctor-availability';
import type { Appointment } from '../../../models/appointment';
import { AvailabilityService } from '../../../services/availability.service';
import { SlotConfigService } from '../../../services/slot-config.service';
import { AppointmentService } from '../../../services/appointment.service';
import type { UpdateAvailabilityRequest } from '../../../models/update-availability-request';

@Component({
  selector: 'app-doctor-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatTableModule,
    MatSnackBarModule,
  ],
  templateUrl: './doctor-dashboard.component.html',
  styleUrls: ['./doctor-dashboard.component.scss'],
})
export class DoctorDashboardComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly keycloak = inject(Keycloak);
  private readonly doctorService = inject(DoctorService);
  private readonly availabilityService = inject(AvailabilityService);
  private readonly slotConfigService = inject(SlotConfigService);
  private readonly appointmentService = inject(AppointmentService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly profileService = inject(ProfileService);

  myProfile: Doctor | null = null;
  loading = true;
  errorMessage: string | null = null;
  availabilityLoading = false;
  availabilitySaving = false;
  slotDurations: number[] = [];
  selectedDays: string[] = [];
  startTime = '09:00';
  endTime = '17:00';
  slotDuration: number | null = null;
  isActive = true;
  availabilityRecord: DoctorAvailability | null = null;
  availabilityList: DoctorAvailability[] = [];
  editingAvailabilityId: string | null = null;
  isAddingNew = false;
  weekDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

  appointmentsLoading = false;
  appointments: Appointment[] = [];

  isEditingProfile = false;
  profileForm: Partial<Doctor> = {};

  ngOnInit() {
    this.loadMyProfile();
    this.loadSlotDurations();
    this.loadAvailability();
    this.loadAppointments();
  }

  loadMyProfile() {
    this.doctorService.getMyProfile().subscribe({
      next: (profile: Doctor) => {
        this.myProfile = profile;
        this.loading = false;
        this.errorMessage = null;
        this.cdr.detectChanges();

        const isComplete = this.profileService.isDoctorProfileComplete(profile);
        if (!isComplete) {
          this.router.navigate([`/${RoutePaths.DoctorProfileCompletion}`], { replaceUrl: true });
          return;
        }
        if (profile.status === 'approved') {
          this.loadSlotDurations();
          this.loadAvailability();
          this.loadAppointments();
        } else {
          this.loadSlotDurations();
        }
      },
      error: (err: Error) => {
        console.error('Error loading profile:', err);
        this.loading = false;
        this.cdr.detectChanges();

        if (err.message.includes('403')) {
          this.errorMessage =
            'Your doctor account is pending approval. Please wait for admin approval.';
        } else {
          this.errorMessage = 'Unable to load your profile. Please try again later.';
        }
      },
    });
  }

  private loadSlotDurations(): void {
    this.slotConfigService.getSlotConfigForDoctor().subscribe({
      next: (config) => {
        this.slotDurations =
          config.allowedDurations && config.allowedDurations.length > 0
            ? config.allowedDurations
            : [15, 30, 45, 60];
        if (!this.slotDuration) {
          this.slotDuration = this.slotDurations[0];
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading slot durations:', err);
        this.slotDurations = [15, 30, 45, 60];
        this.slotDuration = this.slotDurations[0];
        this.cdr.detectChanges();
      },
    });
  }
  // Profile update methods
  startEditingProfile(): void {
    this.isEditingProfile = true;
    this.profileForm = {
      specialty: this.myProfile?.specialty || '',
      imageUrl: this.myProfile?.imageUrl || '',
      bio: this.myProfile?.bio || '',
      phoneNumber: this.myProfile?.phoneNumber || '',
    };
  }
  cancelEditingProfile(): void {
    this.isEditingProfile = false;
    this.profileForm = {};
  }
  updateProfile(): void {
    const profileUpdate: Partial<Doctor> = {
      specialty: this.myProfile?.specialty,
      imageUrl: this.myProfile?.imageUrl,
      bio: this.myProfile?.bio,
      phoneNumber: this.myProfile?.phoneNumber,
    };

    this.doctorService.updateMyProfile(profileUpdate).subscribe({
      next: (updatedDoctor) => {
        this.myProfile = updatedDoctor;
        this.snackBar.open('Profile updated successfully!', 'Close', {
          duration: 3000,
        });
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error updating profile:', err);
        this.snackBar.open('Failed to update profile', 'Close', {
          duration: 3000,
        });
        this.cdr.detectChanges();
      },
    });
  }
  // Normalize backend status values
  private normalizeStatus(status?: string | null): string | null {
    if (status === null || status === undefined) {
      return null;
    }

    const normalized = status.toString().trim().toLowerCase();
    switch (normalized) {
      case '1':
      case 'approved':
        return 'approved';
      case '0':
      case 'pending':
        return 'pending';
      case '2':
      case 'rejected':
        return 'rejected';
      default:
        return normalized || null;
    }
  }

  // Check if doctor is approved
  get isApproved(): boolean {
    return this.normalizeStatus(this.myProfile?.status) === 'approved';
  }

  // Check if doctor is pending
  get isPending(): boolean {
    return this.normalizeStatus(this.myProfile?.status) === 'pending';
  }
  private loadAvailability(): void {
    if (!this.isApproved) {
      return;
    }
    this.availabilityLoading = true;
    this.availabilityService.getAllMyAvailability().subscribe({
      next: (availabilities) => {
        this.availabilityList = availabilities;

        if (availabilities.length > 0 && !this.availabilityRecord) {
          const first = availabilities[0];
          this.availabilityRecord = first;
          this.selectedDays = [...first.workingDays];
          this.startTime = first.startTime;
          this.endTime = first.endTime;
          this.slotDuration = first.slotDuration;
          this.isActive = first.isActive;
        }
        this.availabilityLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading availability:', err);
        this.availabilityLoading = false;
        if (!err.message.includes('403') && !err.message.includes('404')) {
          this.snackBar.open('Failed to load availability', 'Close', {
            duration: 3000,
          });
        }
        this.cdr.detectChanges();
      },
    });
  }

  toggleDay(day: string): void {
    if (this.selectedDays.includes(day)) {
      this.selectedDays = this.selectedDays.filter((d) => d !== day);
    } else {
      this.selectedDays = [...this.selectedDays, day];
    }
  }

  canSaveAvailability(): boolean {
    return (
      this.selectedDays.length > 0 &&
      !!this.startTime &&
      !!this.endTime &&
      !!this.slotDuration &&
      this.startTime < this.endTime
    );
  }

  saveAvailability(): void {
    if (!this.canSaveAvailability()) {
      this.snackBar.open('Select working days, time range, and slot duration', 'Close', {
        duration: 3000,
      });
      return;
    }

    const payload: UpdateAvailabilityRequest = {
      workingDays: this.selectedDays,
      startTime: this.startTime,
      endTime: this.endTime,
      slotDuration: this.slotDuration!,
      acceptBookings: this.isActive,
    };

    console.log('Saving availability with payload:', payload);
    console.log('Selected days:', this.selectedDays);
    console.log('Time range:', this.startTime, '-', this.endTime);
    console.log('Slot duration:', this.slotDuration);

    this.availabilitySaving = true;
    if (this.editingAvailabilityId) {
      this.availabilityService.updateAvailability(this.editingAvailabilityId, payload).subscribe({
        next: (updated) => {
          const index = this.availabilityList.findIndex((a) => a.id === updated.id);
          if (index !== -1) {
            this.availabilityList[index] = updated;
            this.availabilityList = [...this.availabilityList];
          }
          this.resetAvailabilityForm();
          this.availabilitySaving = false;
          this.snackBar.open('Availability updated successfully', 'Close', { duration: 2500 });
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error updating availability:', err);
          console.error('Error details:', {
            status: err?.status,
            statusText: err?.statusText,
            error: err?.error,
            message: err?.error?.message || err?.message,
            payload: payload,
          });
          const errorMessage = err?.error?.message || err?.message || 'Unknown error';
          this.availabilitySaving = false;
          this.snackBar.open(`Failed to update availability: ${errorMessage}`, 'Close', {
            duration: 5000,
          });
          this.cdr.detectChanges();
        },
      });
    } else {
      this.availabilityService.createAvailability(payload).subscribe({
        next: (created) => {
          const existingIndex = this.availabilityList.findIndex((a) => a.id === created.id);
          if (existingIndex === -1) {
            this.availabilityList.push(created);
            this.availabilityList = [...this.availabilityList];
            this.snackBar.open('Availability added successfully', 'Close', { duration: 2500 });
          } else {
            const newEntry: DoctorAvailability = {
              ...created,
              id: `temp-${Date.now()}`, // Generate temporary unique ID
            };
            this.availabilityList.push(newEntry);
            this.availabilityList = [...this.availabilityList];
            this.snackBar.open('Availability added successfully', 'Close', { duration: 2500 });
          }

          this.resetAvailabilityForm();
          this.availabilitySaving = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Error saving availability:', err);
          console.error('Error details:', {
            status: err?.status,
            statusText: err?.statusText,
            error: err?.error,
            message: err?.error?.message || err?.message,
            payload: payload,
          });
          const errorMessage = err?.error?.message || err?.message || 'Unknown error';
          this.availabilitySaving = false;
          this.snackBar.open(`Failed to save availability: ${errorMessage}`, 'Close', {
            duration: 5000,
          });
          this.cdr.detectChanges();
        },
      });
    }
  }

  resetAvailabilityForm(): void {
    this.selectedDays = [];
    this.startTime = '09:00';
    this.endTime = '17:00';
    this.slotDuration = this.slotDurations[0] || null;
    this.isActive = true;
    this.editingAvailabilityId = null;
    this.isAddingNew = false;
    this.availabilityRecord = null;
  }

  editAvailability(availability: DoctorAvailability): void {
    this.editingAvailabilityId = availability.id || null;
    this.availabilityRecord = availability;
    this.selectedDays = [...availability.workingDays];
    this.startTime = availability.startTime;
    this.endTime = availability.endTime;
    this.slotDuration = availability.slotDuration;
    this.isActive = availability.isActive;
    this.isAddingNew = false;

    setTimeout(() => {
      const formElement = document.querySelector('.availability-form');
      if (formElement) {
        formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }

  private loadAppointments(): void {
    if (!this.isApproved) {
      return;
    }
    this.appointmentsLoading = true;
    this.appointmentService.getDoctorAppointments().subscribe({
      next: (appointments) => {
        this.appointments = appointments;
        this.appointmentsLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading appointments:', err);
        this.appointmentsLoading = false;
        if (!err.message.includes('403')) {
          this.snackBar.open('Failed to load appointments', 'Close', {
            duration: 3000,
          });
        }
        this.cdr.detectChanges();
      },
    });
  }

  cancelAppointment(id: string | undefined): void {
    if (!id) return;
    this.appointmentService.cancelAppointment(id).subscribe({
      next: () => {
        this.snackBar.open('Appointment cancelled', 'Close', { duration: 2500 });
        this.loadAppointments();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error cancelling appointment:', err);
        this.snackBar.open('Failed to cancel appointment', 'Close', { duration: 3000 });
        this.cdr.detectChanges();
      },
    });
  }

  deleteAvailability(availability: DoctorAvailability): void {
    if (!availability.id) {
      this.snackBar.open('Cannot delete: Invalid availability ID', 'Close', { duration: 3000 });
      return;
    }

    if (
      !confirm(
        `Are you sure you want to delete this availability?\n\nDays: ${availability.workingDays.join(
          ', '
        )}\nTime: ${availability.startTime} - ${availability.endTime}`
      )
    ) {
      return;
    }

    this.availabilityService.deleteAvailability(availability.id).subscribe({
      next: () => {
        this.availabilityList = this.availabilityList.filter((a) => a.id !== availability.id);
        this.snackBar.open('Availability deleted successfully', 'Close', { duration: 2500 });
        // If we deleted the one we were editing, reset form
        if (this.editingAvailabilityId === availability.id) {
          this.resetAvailabilityForm();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error deleting availability:', err);
        this.snackBar.open('Failed to delete availability', 'Close', { duration: 3000 });
        this.cdr.detectChanges();
      },
    });
  }

  startAddingNew(): void {
    this.resetAvailabilityForm();
    this.isAddingNew = true;
    // Scroll to form
    setTimeout(() => {
      const formElement = document.querySelector('.availability-form');
      if (formElement) {
        formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  }

  cancelEditing(): void {
    this.resetAvailabilityForm();
  }

  formatDays(days: string[]): string {
    return days.map((d) => d.charAt(0) + d.slice(1).toLowerCase()).join(', ');
  }

  getStatusLabel(status: string | null | undefined): string {
    const normalized = this.normalizeStatus(status);
    const labels: Record<string, string> = {
      pending: 'Pending Approval',
      approved: 'Approved',
      rejected: 'Rejected',
    };
    return (normalized && labels[normalized]) || status?.toString() || 'Unknown';
  }

  async logout() {
    await this.keycloak.logout({
      redirectUri: window.location.origin,
    });
  }
}
