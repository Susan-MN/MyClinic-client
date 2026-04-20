export interface CreateCheckoutSessionRequest {
  appointmentId: number;
}

export interface CreateCheckoutSessionResponse {
  sessionId: string;
  checkoutUrl: string;
}

export interface PaymentStatusResponse {
  appointmentId: number;
  paymentStatus: string;
  paidAt: string | null;
  amount: number;
  currency: string;
}
export const PENDING_PAYMENT_APPOINTMENT_KEY = 'pendingPaymentAppointmentId';

/** API returns ids like `appt-123`; payment endpoints need `123`. */
export function parseAppointmentNumericId(id: string | undefined): number | null {
  if (!id) return null;
  const prefixed = /^appt-(\d+)$/i.exec(id);
  if (prefixed) return parseInt(prefixed[1], 10);
  const n = parseInt(id, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}