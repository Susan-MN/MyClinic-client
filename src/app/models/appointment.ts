export interface Appointment {
  id?: string;
  patientId: string;
  patientName?: string;
  doctorId: number;
  slotId?: string | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
}
