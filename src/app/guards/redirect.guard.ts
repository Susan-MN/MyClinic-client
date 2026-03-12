import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import Keycloak from 'keycloak-js';
import { RoutePaths } from '../constants/routes';
import { ProfileService } from '../services/profile-service';
import { DoctorService } from '../services/doctor-service';
import { firstValueFrom } from 'rxjs';

/**
 * Guard that redirects authenticated users to their appropriate dashboard
 * - Admin role checked from Keycloak token
 * - Doctor/Patient roles fetched from database
 * - For doctors, checks profile completion before redirecting
 */
export const redirectGuard: CanActivateFn = async () => {
  const keycloak = inject(Keycloak);
  const router = inject(Router);
  const profileService = inject(ProfileService);
  const doctorService = inject(DoctorService);

  if (!keycloak?.authenticated) {
    return true;
  }

  const roles = keycloak.tokenParsed?.realm_access?.roles || [];

  if (roles.includes('admin')) {
    void router.navigate([`/${RoutePaths.AdminDashboard}`], { replaceUrl: true });
    return false;
  }

  try {
    const profile = await firstValueFrom(profileService.getMyProfile());

    if (!profile.role) {
      void router.navigate([`/${RoutePaths.ChooseRole}`], { replaceUrl: true });
      return false;
    }

    if (profile.role === 'doctor') {
      // Check if doctor profile is complete before redirecting to dashboard
      try {
        const doctorProfile = await firstValueFrom(doctorService.getMyProfile());
        const isComplete = profileService.isDoctorProfileComplete(doctorProfile);

        if (isComplete) {
          void router.navigate([`/${RoutePaths.DoctorDashboard}`], { replaceUrl: true });
        } else {
          void router.navigate([`/${RoutePaths.DoctorProfileCompletion}`], { replaceUrl: true });
        }
      } catch (error) {
        console.log('redirectGuard: Doctor profile not found or error', error);
        void router.navigate([`/${RoutePaths.DoctorProfileCompletion}`], { replaceUrl: true });
      }
      return false;
    } else if (profile.role === 'patient') {
      return true;
    }
  } catch (error) {
    console.log('redirectGuard: Error fetching profile', error);
    return true;
  }

  return true;
};
