import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DoctorService } from '../../services/doctor-service';
import { Doctor } from '../../models/doctor.model';
import { RoutePaths } from '../../constants/routes';

/**
 * Forces newly registered doctors to complete required profile
 */
@Component({
  selector: 'app-doctor-profile-completion',
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './doctor-profile-completion.html',
  styleUrl: './doctor-profile-completion.scss',
})
export class DoctorProfileCompletion implements OnInit {
  private readonly router = inject(Router);
  private readonly doctorService = inject(DoctorService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);

  profile: Partial<Doctor> = {
    specialty: '',
    bio: '',
    phoneNumber: '',
    imageUrl: '',
  };

  loading = false;
  submitting = false;
  ngOnInit(): void {
    this.prefillExistingProfile();
  }

  private prefillExistingProfile(): void {
    this.loading = true;
    this.doctorService.getMyProfile().subscribe({
      next: (doctor) => {
        console.log('Doctor profile received:', doctor);
        this.profile = {
          specialty: doctor.specialty || '',
          bio: doctor.bio || '',
          phoneNumber: doctor.phoneNumber || '',
          imageUrl: doctor.imageUrl || '',
        };
        console.log('Profile set, setting loading to false');
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        console.error('Error loading profile:');
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  submit(): void {
    if (!this.profile.specialty?.trim()) {
      this.snackBar.open('Specialty is required to continue.', 'Close', {
        duration: 3000,
      });
      return;
    }

    this.submitting = true;
    this.doctorService.updateMyProfile(this.profile).subscribe({
      next: () => {
        this.submitting = false;
        this.snackBar.open('Profile saved successfully!', 'Close', {
          duration: 3000,
        });
        void this.router.navigate([`/${RoutePaths.DoctorDashboard}`], { replaceUrl: true });
      },
      error: (err) => {
        console.error('Error saving profile:', err);
        console.error('Error details:', {
          message: err.message,
          status: err.status,
          error: err.error,
          profile: this.profile,
        });
        this.submitting = false;
        this.snackBar.open('Failed to save profile. Please try again.', 'Close', {
          duration: 3000,
        });
      },
    });
  }
}
