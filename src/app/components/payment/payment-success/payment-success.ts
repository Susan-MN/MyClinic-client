import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subscription, timer, of } from 'rxjs';
import { catchError, switchMap, take } from 'rxjs/operators';
import { RoutePaths } from '../../../constants/routes';
import { PaymentService } from '../../../services/payment.service';
import { PENDING_PAYMENT_APPOINTMENT_KEY } from '../../../models/payment';
import type { PaymentStatusResponse } from '../../../models/payment';


@Component({
  selector: 'app-payment-success',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    RouterLink,
  ],
  templateUrl: './payment-success.html',
  styleUrl: './payment-success.scss',
})
export class PaymentSuccess implements OnInit, OnDestroy {
  private readonly paymentService = inject(PaymentService);

  readonly dashboardLink = `/${RoutePaths.UserDashboard}`;

  appointmentId: number | null = null;
  status: PaymentStatusResponse | null = null;
  loading = true;
  pollError: string | null = null;

  private pollSub: Subscription | null = null;
  private readonly maxAttempts = 25;
  private readonly pollIntervalMs = 1500;

  ngOnInit(): void {
    const raw = sessionStorage.getItem(PENDING_PAYMENT_APPOINTMENT_KEY);
    sessionStorage.removeItem(PENDING_PAYMENT_APPOINTMENT_KEY);

    if (!raw) {
      this.loading = false;
      this.pollError =
        'No appointment context was found. You can review your bookings on the dashboard.';
      return;
    }

    const id = parseInt(raw, 10);
    if (!Number.isFinite(id) || id <= 0) {
      this.loading = false;
      this.pollError = 'Invalid appointment context.';
      return;
    }

    this.appointmentId = id;
    this.startPolling();
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
  }

  private startPolling(): void {
    this.pollSub = timer(0, this.pollIntervalMs)
      .pipe(
        take(this.maxAttempts),
        switchMap(() =>
          this.paymentService.getPaymentStatus(this.appointmentId!).pipe(
            catchError(() => of(null as PaymentStatusResponse | null))
          )
        )
      )
      .subscribe({
        next: (s) => {
          if (s) {
            this.status = s;
            const ps = s.paymentStatus?.toLowerCase();
            if (ps === 'paid' || ps === 'failed') {
              this.finish();
            }
          }
        },
        complete: () => {
          if (this.loading) {
            if (!this.status) {
              this.pollError =
                'Could not confirm payment status. Check your appointments on the dashboard.';
            }
            this.finish();
          }
        },
        error: () => this.finish(),
      });
  }

  private finish(): void {
    this.loading = false;
    this.pollSub?.unsubscribe();
    this.pollSub = null;
  }
}