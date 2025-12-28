export interface AppointmentSlot {
  id?: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
  isBlocked?: boolean;
}
