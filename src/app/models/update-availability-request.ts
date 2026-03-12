export interface UpdateAvailabilityRequest {
  workingDays: string[];
  startTime: string;
  endTime: string;
  slotDuration: number;
  acceptBookings: boolean;
}
