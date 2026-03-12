export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export interface DoctorLeave {
  id?: string;
  doctorId: number;
  doctorName?: string; // For admin view
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason?: string; // Optional: "Family vacation", "Sick leave", etc.
  type: 'Leave' | 'Vacation' | 'Holiday' | 'Emergency';
  status: LeaveStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateLeaveRequest {
  startDate: string;
  endDate: string;
  reason?: string;
  type: 'Leave' | 'Vacation' | 'Holiday' | 'Emergency';
}

export interface UpdateLeaveRequest {
  startDate?: string;
  endDate?: string;
  reason?: string;
  type?: 'Leave' | 'Vacation' | 'Holiday' | 'Emergency';
}
