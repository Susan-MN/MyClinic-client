import { CanActivateFn } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { ProfileService } from '../services/profile-service';
import { firstValueFrom } from 'rxjs';
import { RoutePaths } from '../constants/routes';

/**
 * Guard that ensures doctor profile is complete before accessing dashboard
 * Redirects to profile completion page if incomplete
 */
export const profileCompleteGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const profileService = inject(ProfileService);

  try {
    const profile = await firstValueFrom(profileService.getMyProfile());
    // Only check for doctors
    if (profile.role === 'doctor') {
      //  Fetch full doctor profile
      const doctorProfile = await firstValueFrom(profileService.getDoctorProfileForCheck());

      //  Check if profile is complete (has specialty)
      if (!profileService.isDoctorProfileComplete(doctorProfile)) {
        // Step 5: Redirect to completion page
        void router.navigate([`/${RoutePaths.DoctorProfileCompletion}`], { replaceUrl: true });
        return false; // Block route access
      }
    }
    //  Allow access if profile is complete or not a doctor
    return true;
  } catch (error) {
    console.error('profileCompleteGuard: Error checking profile', error);
    // On error, allow access (backend will handle authorization)
    return true;
  }
};
