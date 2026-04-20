import type { Appointment } from './appointment';
import type { PaymentStatusResponse } from './payment';

export interface AppointmentPaymentRow {
  appointment: Appointment;
  payment?: PaymentStatusResponse;
  numericId: number | null;
}