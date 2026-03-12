export type ExceptionType = 'Leave' | 'Holiday' | 'SpecialHours' | 'Blocked';
export type ExceptionStatus = 'Pending' | 'Approved' | 'Rejected';

export interface AvailabilityException {
  id?: number;
  doctorName?: string; // For admin view
  exceptionDate: string; // YYYY-MM-DD (single date, not range)
  isAvailable: boolean; // false = on leave/unavailable
  customStartTime?: string; // Optional override hours
  customEndTime?: string;
  reason?: string;
  exceptionType: ExceptionType;
  status: ExceptionStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateExceptionRequest {
  exceptionDate: string; // Single date
  isAvailable: boolean;
  customStartTime?: string;
  customEndTime?: string;
  reason?: string;
  exceptionType: ExceptionType;
}

export interface UpdateExceptionRequest {
  exceptionDate?: string;
  isAvailable?: boolean;
  customStartTime?: string;
  customEndTime?: string;
  reason?: string;
  exceptionType?: ExceptionType;
}

// For date ranges (multiple dates)
export interface CreateExceptionRangeRequest {
  startDate: string;
  endDate: string;
  isAvailable: boolean;
  customStartTime?: string;
  customEndTime?: string;
  reason?: string;
  exceptionType: ExceptionType;
}
