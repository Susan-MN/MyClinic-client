import { Component, OnInit, inject } from '@angular/core';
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
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { PatientService } from '../../services/patient-service';
import { Patient } from '../../models/patient.model';
import { RoutePaths } from '../../constants/routes';

@Component({
  selector: 'app-patient-profile-completion',
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDatepickerModule,
    MatNativeDateModule,
  ],
  templateUrl: './patient-profile-completion.html',
  styleUrl: './patient-profile-completion.scss',
})
export class PatientProfileCompletion implements OnInit {
  private readonly router = inject(Router);
  private readonly patientService = inject(PatientService);
  private readonly snackBar = inject(MatSnackBar);

  profile: Partial<Patient> = {
    phoneNumber: '',
    address: '',
    dateOfBirth: '',
  };

  loading = false;
  submitting = false;

  ngOnInit() {
    this.loadExistingProfile();
  }
  loadExistingProfile() {
    this.loading = true;
    this.patientService.getMyProfile().subscribe({
      next: (patient) => {
        this.profile = {
          phoneNumber: patient.phoneNumber || '',
          address: patient.address || '',
          dateOfBirth: patient.dateOfBirth || '',
        };
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading profile:', err);
        // Profile might not exist yet, that's okay
        this.loading = false;
      },
    });
  }

  onSubmit() {
    this.submitting = true;

    this.patientService.updateMyProfile(this.profile).subscribe({
      next: () => {
        this.snackBar.open('Profile updated successfully!', 'Close', { duration: 3000 });
        this.submitting = false;
        setTimeout(() => {
          this.router.navigate([`/${RoutePaths.UserDashboard}`], { replaceUrl: true });
        }, 1000);
      },
      error: (err) => {
        console.error('Error updating profile:', err);
        this.snackBar.open('Failed to update profile. Please try again.', 'Close', {
          duration: 3000,
        });
        this.submitting = false;
      },
    });
  }

  onSkip() {
    // Patient can skip profile completion
    this.router.navigate([`/${RoutePaths.UserDashboard}`], { replaceUrl: true });
  }
}
