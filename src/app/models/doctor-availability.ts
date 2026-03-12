import type { AppointmentSlot } from './appointment-slot';

export interface DoctorAvailability {
  id?: string;
  doctorId: number;
  workingDays: string[];
  startTime: string;
  endTime: string;
  slotDuration: number;
  isActive: boolean;
  timeSlots?: AppointmentSlot[];
}
