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
import type { Appointment } from '../../../models/appointment';
import { AvailabilityService } from '../../../services/availability.service';
import { SlotConfigService } from '../../../services/slot-config.service';
import { AppointmentService } from '../../../services/appointment.service';
import { ExceptionService } from '../../../services/exception.service';
import { AvailabilityDay, AvailabilitySchedule } from '../../../models/availability-day';
import {
  AvailabilityException,
  CreateExceptionRequest,
  CreateExceptionRangeRequest,
  UpdateExceptionRequest,
} from '../../../models/availability-exception';
import { MatDatepickerModule } from '@angular/material/datepicker';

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
    MatDatepickerModule,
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
  private readonly exceptionService = inject(ExceptionService);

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
  availabilityDays: AvailabilityDay[] = [];
  availabilitySchedule: AvailabilitySchedule | null = null;
  editingAvailabilityId: number | null = null;
  isAddingNew = false;
  weekDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
  exceptions: AvailabilityException[] = [];
  exceptionsLoading = false;
  showExceptionForm = false;
  exceptionForm: {
    startDate: Date | null;
    endDate: Date | null;
    isAvailable: boolean;
    customStartTime: string;
    customEndTime: string;
    reason: string;
    exceptionType: 'Leave' | 'Holiday' | 'SpecialHours' | 'Blocked';
  } = {
    startDate: null,
    endDate: null,
    isAvailable: false,
    customStartTime: '',
    customEndTime: '',
    reason: '',
    exceptionType: 'Leave',
  };
  editingExceptionId: number | null = null;
  appointmentsLoading = false;
  appointments: Appointment[] = [];

  isEditingProfile = false;
  profileForm: Partial<Doctor> = {};

  ngOnInit() {
    this.loadMyProfile();
    this.loadSlotDurations();
    this.loadAvailabilityDays();
    this.loadAppointments();
    this.loadExceptions();
  }

  loadMyProfile() {
    this.doctorService.getMyProfile().subscribe({
      next: (profile: Doctor) => {
        this.myProfile = profile;
        console.log('Doctor status:', profile.status, 'Type:', typeof profile.status);
        this.loading = false;
        this.errorMessage = null;
        this.cdr.detectChanges();

        const isComplete = this.profileService.isDoctorProfileComplete(profile);
        if (!isComplete) {
          this.router.navigate([`/${RoutePaths.DoctorProfileCompletion}`], { replaceUrl: true });
          return;
        }
        if (profile.status === 'Approved') {
          this.loadSlotDurations();
          this.loadAvailabilityDays();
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
      error: (err: Error) => {
        console.error('Error loading slot durations:', err);
        this.slotDurations = [15, 30, 45, 60];
        this.slotDuration = this.slotDurations[0];
        this.cdr.detectChanges();
      },
    });
  }
  private loadExceptions(): void {
    if (!this.isApproved) {
      return;
    }
    this.exceptionsLoading = true;
    this.exceptionService.getMyExceptions().subscribe({
      next: (exceptions) => {
        this.exceptions = exceptions;
        this.exceptionsLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        console.error('Error loading exceptions:', err);
        this.exceptionsLoading = false;
        if (!err.message.includes('404')) {
          this.snackBar.open('Failed to load exceptions', 'Close', { duration: 3000 });
        }
        this.cdr.detectChanges();
      },
    });
  }
  // Open exception form
  openExceptionForm(exception?: AvailabilityException): void {
    if (exception) {
      this.editingExceptionId = exception.id || null;
      this.exceptionForm = {
        startDate: new Date(exception.exceptionDate),
        endDate: new Date(exception.exceptionDate), // Single date, but allow editing
        isAvailable: exception.isAvailable,
        customStartTime: exception.customStartTime || '',
        customEndTime: exception.customEndTime || '',
        reason: exception.reason || '',
        exceptionType: exception.exceptionType,
      };
    } else {
      this.editingExceptionId = null;
      this.exceptionForm = {
        startDate: null,
        endDate: null,
        isAvailable: false,
        customStartTime: '',
        customEndTime: '',
        reason: '',
        exceptionType: 'Leave',
      };
    }
    this.showExceptionForm = true;
  }

  // Save exception (supports date ranges)
  saveException(): void {
    if (!this.exceptionForm.startDate) {
      this.snackBar.open('Please select a start date', 'Close', { duration: 3000 });
      return;
    }

    // If end date is provided, create range; otherwise single date
    if (this.exceptionForm.endDate && this.exceptionForm.endDate > this.exceptionForm.startDate) {
      const request: CreateExceptionRangeRequest = {
        startDate: this.formatDateForAPI(this.exceptionForm.startDate),
        endDate: this.formatDateForAPI(this.exceptionForm.endDate),
        isAvailable: this.exceptionForm.isAvailable,
        customStartTime: this.exceptionForm.customStartTime || undefined,
        customEndTime: this.exceptionForm.customEndTime || undefined,
        reason: this.exceptionForm.reason || undefined,
        exceptionType: this.exceptionForm.exceptionType,
      };
      console.log('Sending exception range request:', request);
      this.exceptionService.createExceptionRange(request).subscribe({
        next: (created) => {
          if (!Array.isArray(created)) {
            console.error('Expected array but got:', created);
            this.snackBar.open('Invalid response from server', 'Close', { duration: 3000 });
            this.cdr.detectChanges();
            return;
          }
          this.exceptions.push(...created);
          this.exceptions = [...this.exceptions];
          this.cancelExceptionForm();
          this.snackBar.open('Exception range added successfully', 'Close', { duration: 2500 });
          this.cdr.detectChanges();
        },
        error: (err: Error) => {
          console.error('Error creating exception range:', err);
          this.snackBar.open(`Failed to add exception: ${err.message}`, 'Close', {
            duration: 3000,
          });
          this.cdr.detectChanges();
        },
      });
    } else {
      // Single date exception
      const request: CreateExceptionRequest = {
        exceptionDate: this.formatDateForAPI(this.exceptionForm.startDate),
        isAvailable: this.exceptionForm.isAvailable,
        customStartTime: this.exceptionForm.customStartTime || undefined,
        customEndTime: this.exceptionForm.customEndTime || undefined,
        reason: this.exceptionForm.reason || undefined,
        exceptionType: this.exceptionForm.exceptionType,
      };

      if (this.editingExceptionId) {
        const updateRequest: UpdateExceptionRequest = request;
        this.exceptionService.updateException(this.editingExceptionId, updateRequest).subscribe({
          next: (updated) => {
            const index = this.exceptions.findIndex((e) => e.id === updated.id);
            if (index !== -1) {
              this.exceptions[index] = updated;
              this.exceptions = [...this.exceptions];
            }
            this.cancelExceptionForm();
            this.snackBar.open('Exception updated successfully', 'Close', { duration: 2500 });
            this.cdr.detectChanges();
          },
          error: (err: Error) => {
            console.error('Error updating exception:', err);
            this.snackBar.open(`Failed to update exception: ${err.message}`, 'Close', {
              duration: 3000,
            });
            this.cdr.detectChanges();
          },
        });
      } else {
        this.exceptionService.createException(request).subscribe({
          next: (created) => {
            this.exceptions.push(created);
            this.exceptions = [...this.exceptions];
            this.cancelExceptionForm();
            this.snackBar.open('Exception added successfully', 'Close', { duration: 2500 });
            this.cdr.detectChanges();
          },
          error: (err: Error) => {
            console.error('Error creating exception:', err);
            this.snackBar.open(`Failed to add exception: ${err.message}`, 'Close', {
              duration: 3000,
            });
            this.cdr.detectChanges();
          },
        });
      }
    }
  }

  // Delete exception
  deleteException(exception: AvailabilityException): void {
    if (!exception.id) return;

    if (
      !confirm(
        `Are you sure you want to delete this exception?\n\nDate: ${exception.exceptionDate}\nType: ${exception.exceptionType}`
      )
    ) {
      return;
    }

    this.exceptionService.deleteException(exception.id).subscribe({
      next: () => {
        this.exceptions = this.exceptions.filter((e) => e.id !== exception.id);
        this.snackBar.open('Exception deleted successfully', 'Close', { duration: 2500 });
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        console.error('Error deleting exception:', err);
        this.snackBar.open(`Failed to delete exception: ${err.message}`, 'Close', {
          duration: 3000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  // Cancel exception form
  cancelExceptionForm(): void {
    this.showExceptionForm = false;
    this.editingExceptionId = null;
    this.exceptionForm = {
      startDate: null,
      endDate: null,
      isAvailable: false,
      customStartTime: '',
      customEndTime: '',
      reason: '',
      exceptionType: 'Leave',
    };
  }

  // Format date for API (YYYY-MM-DD)
  private formatDateForAPI(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Format date for display
  formatDateForDisplay(date: string): string {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  // Helper: Convert day name to day of week number
  private getDayOfWeekNumber(dayName: string): number | null {
    const dayMap: Record<string, number> = {
      SUNDAY: 0,
      MONDAY: 1,
      TUESDAY: 2,
      WEDNESDAY: 3,
      THURSDAY: 4,
      FRIDAY: 5,
      SATURDAY: 6,
    };
    return dayMap[dayName.toUpperCase()] ?? null;
  }

  // Helper: Convert day of week number to day name
  getDayName(dayOfWeek: number): string {
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    return days[dayOfWeek] || '';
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
      error: (err: Error) => {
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

    const normalized = status.toString().trim();
    // Handle both lowercase and capitalized versions
    const lower = normalized.toLowerCase();
    switch (lower) {
      case '1':
      case 'approved':
        return 'Approved';
      case '0':
      case 'pending':
        return 'Pending';
      case '2':
      case 'rejected':
      case 'declined':
        return 'Declined';
      default:
        // If already capitalized, return as-is
        if (normalized === 'Approved' || normalized === 'Pending' || normalized === 'Declined') {
          return normalized;
        }
        return normalized || null;
    }
  }

  // Check if doctor is approved
  get isApproved(): boolean {
    return this.myProfile?.status === 'Approved';
  }

  // Check if doctor is pending
  get isPending(): boolean {
    return this.myProfile?.status === 'Pending';
  }
  private loadAvailabilityDays(): void {
    this.availabilityLoading = true;
    this.availabilityService.getMyAvailabilityDays().subscribe({
      next: (days) => {
        this.availabilityDays = days;

        // Pre-fill form with first day's settings if available
        if (days.length > 0) {
          const firstDay = days[0];
          this.startTime = firstDay.startTime;
          this.endTime = firstDay.endTime;
          this.slotDuration = firstDay.slotDuration;
          this.isActive = firstDay.isActive;

          // Pre-select days that have availability
          this.selectedDays = days
            .filter((d) => d.isActive)
            .map((d) => this.getDayName(d.dayOfWeek));
        }
        this.availabilityLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        console.error('Error loading availability days:', err);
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

  private validateWorkingDays(days: string[]): boolean {
    if (!days || days.length === 0) {
      return false;
    }

    const validDays = [
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
      'SUNDAY',
    ];

    // Check all days are valid
    for (const day of days) {
      if (!validDays.includes(day.toUpperCase())) {
        return false;
      }
    }

    // Check for duplicates
    const uniqueDays = new Set(days.map((d) => d.toUpperCase()));
    if (uniqueDays.size !== days.length) {
      return false;
    }

    return true;
  }

  canSaveAvailability(): boolean {
    if (this.selectedDays.length === 0 || !this.startTime || !this.endTime || !this.slotDuration) {
      return false;
    }

    // Validate time format (HH:mm)
    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(this.startTime) || !timeRegex.test(this.endTime)) {
      return false;
    }

    // Validate start time is before end time
    const startMinutes = this.timeStringToMinutes(this.startTime);
    const endMinutes = this.timeStringToMinutes(this.endTime);

    if (startMinutes >= endMinutes) {
      return false;
    }

    // Validate slot duration fits in time range
    const timeRange = endMinutes - startMinutes;
    if (this.slotDuration > timeRange) {
      return false;
    }
    if (timeRange < this.slotDuration!) {
      return false;
    }
    if (!this.slotDurations.includes(this.slotDuration!)) {
      return false;
    }
    if (!this.validateWorkingDays(this.selectedDays)) {
      return false;
    }
    return true;
  }

  private timeStringToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private hasOverlappingAvailability(
    dayOfWeek: number,
    startTime: string,
    endTime: string
  ): boolean {
    // Check if new availability overlaps with existing ones for the same day
    const existingDay = this.availabilityDays.find(
      (d) => d.dayOfWeek === dayOfWeek && d.id !== this.editingAvailabilityId
    );
    if (!existingDay || !existingDay.isActive) {
      return false;
    }

    // Check if time ranges overlap
    const newStart = this.timeStringToMinutes(startTime);
    const newEnd = this.timeStringToMinutes(endTime);
    const existingStart = this.timeStringToMinutes(existingDay.startTime);
    const existingEnd = this.timeStringToMinutes(existingDay.endTime);

    return (
      (newStart >= existingStart && newStart < existingEnd) ||
      (newEnd > existingStart && newEnd <= existingEnd) ||
      (newStart <= existingStart && newEnd >= existingEnd)
    );
  }

  saveAvailability(): void {
    if (!this.canSaveAvailability()) {
      this.snackBar.open('Select working days, time range, and slot duration', 'Close', {
        duration: 3000,
      });
      return;
    }

    // Check for overlaps first
    for (const dayName of this.selectedDays) {
      const dayOfWeek = this.getDayOfWeekNumber(dayName);
      if (dayOfWeek !== null) {
        if (this.hasOverlappingAvailability(dayOfWeek, this.startTime, this.endTime)) {
          this.snackBar.open(
            `Availability for ${dayName} overlaps with existing schedule. Please adjust the time.`,
            'Close',
            { duration: 5000 }
          );
          return;
        }
      }
    }

    // Validate doctor ID
    if (!this.myProfile?.id) {
      this.snackBar.open('Invalid doctor profile. Please refresh the page.', 'Close', {
        duration: 3000,
      });
      return;
    }

    // Build array of AvailabilityDay objects
    const daysToSave: AvailabilityDay[] = [];

    this.selectedDays.forEach((dayName) => {
      const dayOfWeek = this.getDayOfWeekNumber(dayName);
      if (dayOfWeek !== null) {
        // Find existing day to update or create new
        const existingDay = this.availabilityDays.find((d) => d.dayOfWeek === dayOfWeek);

        // Only include ID if we're updating an existing record
        // Note: doctorId might not be needed in request body since endpoint is /me/availability/days
        const dayToSave: AvailabilityDay = {
          doctorId: this.myProfile!.id!, // Keep for type compatibility, backend may ignore it
          dayOfWeek: dayOfWeek,
          startTime: this.startTime,
          endTime: this.endTime,
          slotDuration: this.slotDuration!,
          isActive: this.isActive,
        };

        // Include ID only if updating existing record
        if (existingDay?.id) {
          dayToSave.id = existingDay.id;
        }

        daysToSave.push(dayToSave);
      }
    });

    if (daysToSave.length === 0) {
      this.snackBar.open('Select at least one working day', 'Close', { duration: 3000 });
      return;
    }

    console.log('Saving availability days:', JSON.stringify(daysToSave, null, 2));
    console.log('Selected days:', this.selectedDays);
    console.log('Time range:', this.startTime, '-', this.endTime);
    console.log('Slot duration:', this.slotDuration);
    console.log('Doctor ID:', this.myProfile.id);

    this.availabilitySaving = true;
    this.availabilityService.saveAvailabilityDays(daysToSave).subscribe({
      next: (savedDays) => {
        console.log('Successfully saved availability days:', savedDays);

        // Ensure savedDays is an array
        if (!Array.isArray(savedDays)) {
          console.error('Expected array but got:', savedDays);
          this.availabilitySaving = false;
          this.snackBar.open('Error: Invalid response from server', 'Close', { duration: 3000 });
          this.cdr.detectChanges();
          return;
        }

        // Update local list
        savedDays.forEach((savedDay) => {
          const index = this.availabilityDays.findIndex((d) => d.dayOfWeek === savedDay.dayOfWeek);
          if (index !== -1) {
            this.availabilityDays[index] = savedDay;
          } else {
            this.availabilityDays.push(savedDay);
          }
        });
        this.availabilityDays = [...this.availabilityDays];
        this.resetAvailabilityForm();
        this.availabilitySaving = false;
        this.snackBar.open('Availability saved successfully', 'Close', { duration: 2500 });
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        console.error('Error saving availability:', err);
        console.error('Request payload:', JSON.stringify(daysToSave, null, 2));

        let errorMessage = 'Unknown error';
        if (err instanceof Error) {
          errorMessage = err.message;
          // Provide more helpful error messages
          if (err.message.includes('404') || err.message.includes('not found')) {
            errorMessage =
              'Backend endpoint not found. Please ensure the backend API is running and the endpoint /api/doctors/me/availability/days exists.';
          } else if (err.message.includes('401') || err.message.includes('Unauthorized')) {
            errorMessage = 'Authentication failed. Please log in again.';
          } else if (err.message.includes('403') || err.message.includes('Forbidden')) {
            errorMessage = 'You do not have permission to save availability.';
          } else if (err.message.includes('400') || err.message.includes('Invalid')) {
            errorMessage = 'Invalid data format. Please check your input.';
          }
        }

        this.availabilitySaving = false;
        this.snackBar.open(`Failed to save availability: ${errorMessage}`, 'Close', {
          duration: 7000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  resetAvailabilityForm(): void {
    this.selectedDays = [];
    this.startTime = '09:00';
    this.endTime = '17:00';
    this.slotDuration = this.slotDurations[0] || null;
    this.isActive = true;
    this.editingAvailabilityId = null;
    this.isAddingNew = false;
  }

  editAvailability(availability: AvailabilityDay): void {
    this.editingAvailabilityId = availability.id || null;
    this.selectedDays = [this.getDayName(availability.dayOfWeek)];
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
    this.appointmentsLoading = true;
    this.appointmentService.getDoctorAppointments().subscribe({
      next: (appointments) => {
        this.appointments = appointments;
        this.appointmentsLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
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
      error: (err: Error) => {
        console.error('Error cancelling appointment:', err);
        this.snackBar.open('Failed to cancel appointment', 'Close', { duration: 3000 });
        this.cdr.detectChanges();
      },
    });
  }

  deleteAvailability(availability: AvailabilityDay): void {
    if (!availability.id) {
      this.snackBar.open('Cannot delete: Invalid availability ID', 'Close', { duration: 3000 });
      return;
    }

    if (
      !confirm(
        `Are you sure you want to delete availability for ${this.getDayName(
          availability.dayOfWeek
        )}?`
      )
    ) {
      return;
    }

    this.availabilityService.deleteAvailabilityDay(availability.id).subscribe({
      next: () => {
        this.availabilityDays = this.availabilityDays.filter((a) => a.id !== availability.id);
        this.snackBar.open('Availability deleted successfully', 'Close', { duration: 2500 });
        // If we deleted the one we were editing, reset form
        if (this.editingAvailabilityId === availability.id) {
          this.resetAvailabilityForm();
        }
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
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

  getExceptionStatusClass(status: string): string {
    switch (status) {
      case 'Pending':
        return 'status-pending';
      case 'Approved':
        return 'status-approved';
      case 'Rejected':
        return 'status-rejected';
      default:
        return '';
    }
  }

  // Format exception status
  formatExceptionStatus(status: string): string {
    switch (status) {
      case 'Pending':
        return 'Pending Approval';
      case 'Approved':
        return 'Approved';
      case 'Rejected':
        return 'Rejected';
      default:
        return status;
    }
  }

  async logout() {
    await this.keycloak.logout({
      redirectUri: window.location.origin,
    });
  }
}
