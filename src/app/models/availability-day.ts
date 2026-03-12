export interface AvailabilityDay {
  id?: number;
  doctorId: number;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  startTime: string; // "09:00" format
  endTime: string; // "17:00" format
  slotDuration: number; // minutes
  isActive: boolean;
}

// Request to save multiple days at once
export interface SaveAvailabilityDaysRequest {
  days: AvailabilityDay[];
}

// Response - grouped schedule
export interface AvailabilitySchedule {
  doctorId: number;
  days: AvailabilityDay[];
}
