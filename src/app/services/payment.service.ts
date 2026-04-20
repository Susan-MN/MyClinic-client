import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';
import type {
  CreateCheckoutSessionRequest,
  CreateCheckoutSessionResponse,
  PaymentStatusResponse,
} from '../models/payment';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/payments`;

  createCheckoutSession(appointmentId: number): Observable<CreateCheckoutSessionResponse> {
    return this.http.post<CreateCheckoutSessionResponse>(`${this.baseUrl}/checkout-session`, {
      appointmentId,
    } satisfies CreateCheckoutSessionRequest);
  }

  getPaymentStatus(appointmentId: number): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(`${this.baseUrl}/status/${appointmentId}`);
  }
}