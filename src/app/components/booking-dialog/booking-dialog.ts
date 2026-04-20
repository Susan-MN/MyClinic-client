import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AppointmentService } from '../../services/appointment.service';
import { AvailabilityService } from '../../services/availability.service';
import { AppointmentSlot } from '../../models/appointment-slot';
import { AvailabilitySchedule } from '../../models/availability-day';
import { Doctor } from '../../models/doctor.model';
import Keycloak from 'keycloak-js';
import { ExceptionService } from '../../services/exception.service';
import { AvailabilityException } from '../../models/availability-exception';

@Component({
  selector: 'app-booking-dialog',
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatFormFieldModule,
    MatInputModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './booking-dialog.html',
  styleUrl: './booking-dialog.scss',
})
export class BookingDialogComponent implements OnInit {
  private dialogRef = inject(MatDialogRef<BookingDialogComponent>);
  private appointmentService = inject(AppointmentService);
  private availabilityService = inject(AvailabilityService);
  private snackBar = inject(MatSnackBar);
  private data = inject<{ doctor: Doctor }>(MAT_DIALOG_DATA);
  private cdr = inject(ChangeDetectorRef);
  private keycloak = inject(Keycloak);
  private readonly exceptionService = inject(ExceptionService);

  doctor: Doctor;
  selectedDate: Date = new Date();
  minDate: Date = new Date();
  maxDate: Date = new Date();
  slots: AppointmentSlot[] = [];
  isLoading = false;
  availabilitySchedule: AvailabilitySchedule | null = null;
  selectedSlot: AppointmentSlot | null = null;
  isBooking = false;
  doctorExceptions: AvailabilityException[] = [];
  readonly fallbackImage =
    'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="100%" height="100%" fill="%23e0e7ff"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="16" fill="%234c1d95">Dr</text></svg>';

  constructor() {
    this.doctor = this.data.doctor;
    this.maxDate.setDate(this.maxDate.getDate() + 30);
  }

  ngOnInit() {
    this.loadAvailability();
    this.loadDoctorExceptions();
  }

  // Load doctor's availability schedule
  private loadAvailability(): void {
    if (!this.doctor.id) {
      this.showMessage('Invalid doctor information');
      return;
    }

    this.availabilityService.getAvailabilityForDoctor(this.doctor.id).subscribe({
      next: (schedule) => {
        this.availabilitySchedule = schedule;
        this.loadSlots();
      },
      error: (err: Error) => {
        console.error('Error loading availability:', err);
        this.showMessage('Failed to load doctor availability');
        this.loadSlots();
      },
    });
  }

  // Load doctor's exceptions
  private loadDoctorExceptions(): void {
    if (!this.doctor.id) return;

    this.exceptionService.getDoctorExceptions(this.doctor.id).subscribe({
      next: (exceptions) => {
        this.doctorExceptions = exceptions;
        this.loadSlots(); // Reload slots to mark exception dates
      },
      error: (err: Error) => {
        console.error('Error loading doctor exceptions:', err);
        // Continue with slot loading even if exceptions fail (404 is OK)
        this.loadSlots();
      },
    });
  }

  // Book the selected time slot
  bookAppointment(slot: AppointmentSlot) {
    if (!this.keycloak?.authenticated) {
      this.showMessage('Please login to book an appointment');
      this.dialogRef.close();
      this.keycloak.login({
        redirectUri: `${window.location.origin}`,
      });
      return;
    }

    if (slot.isBooked || slot.isBlocked) {
      this.showMessage('This slot is not available');
      return;
    }
    // Select the slot (turn it red)
    this.selectedSlot = slot;
    this.cdr.detectChanges();

    // Book the appointment
    this.isBooking = true;
    this.isLoading = true;

    if (!slot.id) {
      const doctorDbId = Number(this.doctor.id);
      // Ensure slot has the correct date from selectedDate
      const appointmentDate = slot.date || this.formatDateForAPI(this.selectedDate);
      const slotWithDate = { ...slot, date: appointmentDate };
      console.log('Booking with doctorDbId:', doctorDbId, 'slot:', slotWithDate);
      this.appointmentService.bookAppointmentBySlot(doctorDbId, slotWithDate).subscribe({
        next: (appointment) => {
          // Immediately mark the slot as booked for instant visual feedback
          const currentDateString = this.formatDateForAPI(this.selectedDate);
          const slotIndex = this.slots.findIndex(
            (s) =>
              s.startTime === slot.startTime &&
              s.endTime === slot.endTime &&
              (s.date === slot.date || s.date === slotWithDate.date || s.date === currentDateString)
          );

          if (slotIndex !== -1) {
            console.log('Marking slot as booked:', {
              index: slotIndex,
              slot: this.slots[slotIndex],
              startTime: slot.startTime,
              endTime: slot.endTime,
            });

            // Mark slot as booked immediately - use spread operator to create new array
            this.slots = this.slots.map((s, idx) =>
              idx === slotIndex ? { ...s, isBooked: true } : s
            );

            // Double-check the update worked
            console.log('Slot marked as booked, new state:', this.slots[slotIndex]);
            console.log('Slot isBooked value:', this.slots[slotIndex].isBooked);
            console.log('getSlotClass result:', this.getSlotClass(this.slots[slotIndex]));
          } else {
            console.warn('Could not find slot to mark as booked:', {
              slot: slot,
              slotWithDate: slotWithDate,
              currentDate: currentDateString,
              allSlots: this.slots,
            });
          }

          // Defer state changes to avoid NG0100 error
          this.deferStateChange(() => {
            this.isLoading = false;
            this.isBooking = false;
            this.selectedSlot = null;
            this.cdr.detectChanges();
            this.showMessage('Appointment booked successfully!');
          });

          // Wait longer so user can see the grey slot, then close dialog
          setTimeout(() => {
            this.dialogRef.close({ success: true, appointment: appointment });
          }, 4000); // 4 seconds to see the color change
        },
        error: (err: Error) => {
          console.error('Booking failed:', err);
          let errorMessage = 'Booking failed. Please try again.';
          if (err instanceof HttpErrorResponse && err?.error?.message) {
            errorMessage = err.error.message;
          } else if (err?.message) {
            errorMessage = err.message;
          }
          this.showMessage(errorMessage);

          this.deferStateChange(() => {
            this.isLoading = false;
            this.isBooking = false;
            this.selectedSlot = null;
            this.loadSlots();
          });
        },
      });
      return;
    }
    // Slot has ID, use existing booking method
    this.appointmentService.bookAppointment(slot.id).subscribe({
      next: (appointment) => {
        // Immediately mark the slot as booked for instant visual feedback
        const slotIndex = this.slots.findIndex((s) => s.id === slot.id);

        if (slotIndex !== -1) {
          // Mark slot as booked immediately - use spread operator to create new array
          this.slots = this.slots.map((s, idx) =>
            idx === slotIndex ? { ...s, isBooked: true } : s
          );

          console.log('Slot marked as booked, new state:', this.slots[slotIndex]);
          console.log('getSlotClass result:', this.getSlotClass(this.slots[slotIndex]));
        }

        // Defer all state changes to avoid NG0100 error
        setTimeout(() => {
          // Reset loading states
          this.isLoading = false;
          this.isBooking = false;
          this.selectedSlot = null;

          // Force change detection to update UI
          this.cdr.detectChanges();

          // Show success message
          this.showMessage('Appointment booked successfully!');
        }, 0);

        // Wait longer so user can see the grey slot, then close dialog
        setTimeout(() => {
          this.dialogRef.close({ success: true, appointment: appointment });
        }, 4000); // 4 seconds to see the color change
      },
      error: (err: Error) => {
        console.error('Booking failed:', err);
        let errorMessage = 'Booking failed. Please try again.';
        if (err instanceof HttpErrorResponse && err?.error?.message) {
          errorMessage = err.error.message;
        } else if (err?.message) {
          errorMessage = err.message;
        }
        this.showMessage(errorMessage);
        // Defer state changes to avoid ExpressionChangedAfterItHasBeenCheckedError
        setTimeout(() => {
          this.isLoading = false;
          this.isBooking = false;
          this.selectedSlot = null;
          this.loadSlots();
        }, 0);
      },
    });
  }
  // Get CSS class for slot styling
  getSlotClass(slot: AppointmentSlot): string {
    // Check if this slot is selected (compare by properties, not reference)
    if (this.isSlotSelected(slot) && !slot.isBooked && !slot.isBlocked) {
      return 'selected';
    }
    if (slot.isBlocked) return 'blocked';
    if (slot.isBooked) return 'booked';
    return 'available';
  }

  // Check if a slot is selected by comparing properties
  isSlotSelected(slot: AppointmentSlot): boolean {
    if (!this.selectedSlot) return false;
    return (
      this.selectedSlot.date === slot.date &&
      this.selectedSlot.startTime === slot.startTime &&
      this.selectedSlot.endTime === slot.endTime &&
      this.selectedSlot.doctorId === slot.doctorId
    );
  }

  // When user selects a different date
  onDateChange(date: Date | null) {
    if (date) {
      this.selectedDate = date;
      this.loadSlots();
    }
  }
  //generating slots
  loadSlots() {
    if (!this.doctor.id) {
      return;
    }
    this.isLoading = true;
    const dateString = this.formatDateForAPI(this.selectedDate);

    // Try to get slots from backend first
    this.appointmentService.getAvailableSlots(this.doctor.id, dateString).subscribe({
      next: (data) => {
        if (data && data.length > 0) {
          const slotsWithDate = data.map((slot) => ({
            ...slot,
            date: slot.date || dateString,
          }));

          this.verifyAndMarkBookedSlots(slotsWithDate, dateString);
        } else {
          this.generateSlotsFromAvailability(dateString);
        }
      },
      error: (err: Error) => {
        console.error('Error loading slots from API:', err);

        this.generateSlotsFromAvailability(dateString);
      },
    });
  }

  // Verify slots against database appointments and mark as booked
  private verifyAndMarkBookedSlots(slots: AppointmentSlot[], dateString: string): void {
    if (!this.doctor.id) {
      this.slots = slots;
      setTimeout(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }, 0);
      return;
    }

    // Try to get appointments to verify booking status (optional - endpoint may not exist)
    this.appointmentService.getAppointmentsForDoctorOnDate(this.doctor.id, dateString).subscribe({
      next: (appointments) => {
        // Mark slots as booked if they match existing appointments
        slots.forEach((slot) => {
          const matchingAppointment = appointments.find(
            (apt) =>
              apt.appointmentDate === slot.date &&
              apt.startTime === slot.startTime &&
              apt.endTime === slot.endTime &&
              apt.status !== 'Cancelled'
          );
          if (matchingAppointment && !slot.isBooked) {
            slot.isBooked = true;
          }
        });

        this.slots = slots;
        this.deferStateChange(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        });
      },
      error: (err: Error) => {
        // If endpoint doesn't exist (404), silently use slots as-is (backend should have marked them)
        // Only log non-404 errors
        if (err instanceof HttpErrorResponse && err.status === 404) {
          // Silently handle 404 - endpoint doesn't exist yet
        } else {
          console.warn('Could not verify appointments:', err);
        }
        this.slots = slots;
        this.deferStateChange(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  // Generate slots dynamically from doctor's availability
  private generateSlotsFromAvailability(dateString: string): void {
    if (!this.availabilitySchedule) {
      this.slots = [];
      setTimeout(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }, 0);
      return;
    }

    // Check if date is on exception (leave/unavailable)
    if (this.exceptionService.isDateOnException(this.doctorExceptions, dateString)) {
      this.slots = [];
      setTimeout(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }, 0);
      return;
    }

    // Get day of week (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
    const dayOfWeek = this.getDayOfWeek(this.selectedDate);

    // Find availability for this day
    const dayAvailability = this.availabilitySchedule.days.find(
      (d) => d.dayOfWeek === dayOfWeek && d.isActive
    );

    if (!dayAvailability) {
      this.slots = [];
      setTimeout(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }, 0);
      return;
    }

    // Check for exception with custom hours
    const exception = this.doctorExceptions.find(
      (e) => e.exceptionDate === dateString && e.status === 'Approved' && e.isAvailable
    );

    const startTime = exception?.customStartTime || dayAvailability.startTime;
    const endTime = exception?.customEndTime || dayAvailability.endTime;
    const slotDuration = dayAvailability.slotDuration;

    // Generate slots
    const slots: AppointmentSlot[] = [];
    const startMinutes = this.timeStringToMinutes(startTime);
    const endMinutes = this.timeStringToMinutes(endTime);

    for (
      let current = startMinutes;
      current + slotDuration <= endMinutes;
      current += slotDuration
    ) {
      slots.push({
        doctorId: String(this.doctor.id!),
        date: dateString,
        startTime: this.minutesToTimeString(current),
        endTime: this.minutesToTimeString(current + slotDuration),
        isBooked: false,
        isBlocked: false,
      });
    }

    // Fetch appointments from database to mark slots as booked
    this.markBookedSlotsFromDatabase(slots, dateString);
  }

  // Fetch appointments from database and mark slots as booked
  private markBookedSlotsFromDatabase(slots: AppointmentSlot[], dateString: string): void {
    if (!this.doctor.id) {
      this.slots = slots;
      setTimeout(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }, 0);
      return;
    }

    // Try to get appointments for this doctor on this date (optional - endpoint may not exist)
    this.appointmentService.getAppointmentsForDoctorOnDate(this.doctor.id, dateString).subscribe({
      next: (appointments) => {
        // Mark slots as booked if they match existing appointments
        slots.forEach((slot) => {
          const matchingAppointment = appointments.find(
            (apt) =>
              apt.appointmentDate === slot.date &&
              apt.startTime === slot.startTime &&
              apt.endTime === slot.endTime &&
              apt.status !== 'Cancelled'
          );
          if (matchingAppointment) {
            slot.isBooked = true;
            if (matchingAppointment.slotId) {
              slot.id = matchingAppointment.slotId;
            }
          }
        });

        this.slots = slots;
        this.deferStateChange(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        });
      },
      error: (err: Error) => {
        // If endpoint doesn't exist (404), silently use slots as-is
        // Only log non-404 errors
        if (err instanceof HttpErrorResponse && err.status === 404) {
          // Silently handle 404 - endpoint doesn't exist yet
        } else {
          console.warn('Could not fetch appointments:', err);
        }
        this.slots = slots;
        this.deferStateChange(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        });
      },
    });
  }

  // Helper: Convert time string (HH:mm) to minutes
  private timeStringToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  // Helper: Convert minutes to time string (HH:mm)
  private minutesToTimeString(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  // Helper: Get day of week (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
  private getDayOfWeek(date: Date): number {
    return date.getDay();
  }

  // Helper: Convert day number to day name (MONDAY, TUESDAY, etc.)
  private getDayName(dayOfWeek: number): string {
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    return days[dayOfWeek];
  }

  // Helper method to defer state changes and avoid NG0100 errors
  private deferStateChange(callback: () => void): void {
    setTimeout(callback, 0);
  }

  // Mark a slot as booked immediately for instant visual feedback
  private markSlotAsBooked(bookedSlot: AppointmentSlot): void {
    // Find the slot by matching time and date (more flexible matching)
    const slotIndex = this.slots.findIndex(
      (slot) =>
        slot.startTime === bookedSlot.startTime &&
        slot.endTime === bookedSlot.endTime &&
        (slot.date === bookedSlot.date ||
          slot.date === this.formatDateForAPI(this.selectedDate) ||
          bookedSlot.date === this.formatDateForAPI(this.selectedDate))
    );

    if (slotIndex !== -1) {
      // Create a new array to trigger Angular change detection
      this.slots = this.slots.map((slot, index) => {
        if (index === slotIndex) {
          return {
            ...slot,
            isBooked: true,
          };
        }
        return slot;
      });
      // Trigger change detection to update the UI
      this.cdr.detectChanges();
      console.log('Slot marked as booked:', this.slots[slotIndex]);
    } else {
      console.warn('Could not find slot to mark as booked:', bookedSlot);
    }
  }

  // Convert Date to 'YYYY-MM-DD' format for API
  formatDateForAPI(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // Format date for display: "Monday, November 15, 2025"
  formatDateForDisplay(date: Date): string {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  // Show notification message
  showMessage(message: string) {
    this.snackBar.open(message, 'Close', { duration: 3000 });
  }

  // Close dialog without booking
  closeDialog() {
    this.dialogRef.close();
  }

  onImageError(event: Event) {
    const target = event.target as HTMLImageElement | null;
    if (target) {
      target.src = this.fallbackImage;
    }
  }
}
