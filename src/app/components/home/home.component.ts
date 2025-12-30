import { Component, inject, OnInit, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, NavigationEnd } from '@angular/router';
import { filter, takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import Keycloak from 'keycloak-js';
import { RoutePaths } from '../../constants/routes';
import { DoctorService } from '../../services/doctor-service';
import { Doctor } from '../../models/doctor.model';
import { BookingDialogComponent } from '../booking-dialog/booking-dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatIconModule,
    MatDialogModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    FormsModule,
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit, OnDestroy {
  private readonly keycloak = inject(Keycloak);
  private readonly doctorService = inject(DoctorService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);
  private destroy$ = new Subject<void>();

  doctors: Doctor[] = [];
  filteredDoctors: Doctor[] = [];
  specialties: string[] = ['All'];
  searchText = '';
  selectedSpecialty = 'All';
  loading = false;
  isAuthenticated = false;

  // Mock data for categories
  categories = [
    { name: 'Dermatology', icon: 'spa' },
    { name: 'Orthopedics', icon: 'accessibility_new' },
    { name: 'Neurology', icon: 'psychology' },
    { name: 'Dentistry', icon: 'dentistry' },
    { name: 'Physiotherapy', icon: 'fitness_center' },
    { name: 'General Medicine', icon: 'medical_services' },
  ];

  // Mock data for health packages
  healthPackages = [
    {
      title: 'Comprehensive Health Check',
      description:
        'Full body assessment including blood tests, vital checks, and specialist consultations for overall health.',
      price: '199.99',
      originalPrice: '299.99',
      tag: 'Most Popular',
      tagColor: '#FF6B6B',
    },
    {
      title: "Women's Wellness Scan",
      description:
        "Tailored health package focusing on women's specific health needs, including gynecological and breast screenings.",
      price: '249.99',
      originalPrice: '349.99',
      tag: 'New',
      tagColor: '#4ECDC4',
    },
    {
      title: 'Diabetic Care Plan',
      description:
        'Specialized package for diabetic patients, offering regular monitoring, dietary advice, and complication screening.',
      price: '233.99',
      originalPrice: '289.99',
      tag: 'Best Value',
      tagColor: '#45B7D1',
    },
    {
      title: 'Pediatric Growth Monitor',
      description:
        "Designed for children's healthy development, includes regular check-ups, vaccinations, and nutritional guidance.",
      price: '99.99',
      originalPrice: '149.99',
      tag: 'Family Focus',
      tagColor: '#FFA07A',
    },
  ];

  // Mock data for testimonials
  testimonials = [
    {
      name: 'Robert P.',
      comment:
        '"I was impressed by the quick response and thorough care I received. The health package I chose was comprehensive and offered great value. A reliable service!"',
      image: 'assets/images/patient1.jpg', // Placeholder, will use generic avatar in template if fail
    },
    {
      name: 'Sophia L.',
      comment:
        '"Finding a specialist has never been easier. The platform is intuitive, and the detailed doctor profiles helped me make an informed decision. Exceptional service!"',
      image: 'assets/images/patient2.jpg',
    },
    {
      name: 'David M.',
      comment:
        '"The home visit service saved me time and hassle. The nurse was professional and efficient. MyClinic truly puts convenience first."',
      image: 'assets/images/patient3.jpg',
    },
  ];

  // Mock features
  features = [
    {
      title: 'Easy Online Booking',
      icon: 'event_available',
      description: 'Schedule appointments with top doctors seamlessly, any time, anywhere.',
    },
    {
      title: 'Expert & Verified Doctors',
      icon: 'medical_information',
      description: 'Access a network of highly qualified and experienced medical professionals.',
    },
    {
      title: 'Personalized Care Plans',
      icon: 'health_and_safety',
      description: 'Receive treatment plans tailored specifically to your unique health needs.',
    },
    {
      title: '24/7 Support',
      icon: 'headset_mic',
      description: 'Our dedicated support team is available around the clock to assist you.',
    },
  ];

  ngOnInit(): void {
    this.checkAuthentication();
    this.loadDoctors();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.checkAuthentication();
      });
  }

  private checkAuthentication(): void {
    this.isAuthenticated = this.keycloak?.authenticated || false;
    this.cdr.detectChanges();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadDoctors(): void {
    this.loading = true;
    this.doctorService.getApprovedDoctors().subscribe({
      next: (doctors: Doctor[]) => {
        this.doctors = doctors;
        this.specialties = ['All', ...this.extractSpecialties(doctors)];
        this.filterDoctors();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[Home] Error loading doctors:', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  onSearchTextChange(): void {
    this.filterDoctors();
  }

  onSpecialtyChange(): void {
    this.filterDoctors();
  }

  viewProfile(doctor: Doctor): void {
    if (!doctor.id) {
      return;
    }
    this.router.navigate(['/doctor', doctor.id]);
  }

  private filterDoctors(): void {
    const searchText = this.searchText.trim().toLowerCase();
    const selectedSpecialty = this.selectedSpecialty.trim().toLowerCase();

    this.filteredDoctors = this.doctors.filter((doctor) => {
      const nameMatches = !searchText || doctor.username?.toLowerCase().includes(searchText);

      const specialtyMatches =
        selectedSpecialty === 'all' || doctor.specialty?.toLowerCase() === selectedSpecialty;

      return nameMatches && specialtyMatches;
    });
  }

  private extractSpecialties(doctors: Doctor[]): string[] {
    const specialties: string[] = [];

    for (const doctor of doctors) {
      if (doctor.specialty && !specialties.includes(doctor.specialty)) {
        specialties.push(doctor.specialty);
      }
    }

    return specialties;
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

  //  Get doctor specialty
  getDoctorSpecialty(doctor: Doctor): string {
    return doctor.specialty || 'General Practice';
  }

  onLogin() {
    this.keycloak.login({
      redirectUri: `${window.location.origin}`,
    });
  }

  async onLogout() {
    await this.keycloak.logout({
      redirectUri: window.location.origin,
    });
  }

  // New user registration - will select role after
  onRegister() {
    this.keycloak.register({
      redirectUri: `${window.location.origin}/${RoutePaths.ChooseRole}`,
    });
  }

  // Admin login - direct to admin dashboard
  onAdminLogin() {
    this.keycloak.login({
      redirectUri: `${window.location.origin}/${RoutePaths.AdminDashboard}`,
    });
  }

  // Open booking dialog for selected doctor
  openBookingDialog(doctor: Doctor): void {
    if (!this.keycloak?.authenticated) {
      this.snackBar.open('Please login to book an appointment', 'Close', {
        duration: 3000,
        horizontalPosition: 'center',
        verticalPosition: 'top',
      });
      this.keycloak.login({
        redirectUri: `${window.location.origin}`,
      });
      return;
    }

    const dialogRef = this.dialog.open(BookingDialogComponent, {
      width: '600px',
      maxWidth: '95vw',
      data: { doctor: doctor },
    });

    // Handle dialog close
    dialogRef.afterClosed().subscribe((result) => {
      if (result?.success) {
        const appointment = result.appointment;
        // Show success notification
        this.snackBar.open(
          `✓ Appointment booked with ${doctor.username} on ${appointment.appointmentDate} at ${appointment.startTime}`,
          'Close',
          {
            duration: 5000,
            horizontalPosition: 'center',
            verticalPosition: 'top',
            panelClass: ['success-snackbar'],
          }
        );

        setTimeout(() => {
          this.loadDoctors();
        }, 0);
      }
    });
  }
}
