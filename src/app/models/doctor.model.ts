export type DoctorStatus = 'Pending' | 'Approved' | 'Declined';

export interface Doctor {
  id?: number;
  keycloakId?: string;
  username?: string;
  email?: string;
  specialty?: string;
  imageUrl?: string;
  bio?: string;
  phoneNumber?: string;
  status?: DoctorStatus;
  profileComplete?: boolean;
}
