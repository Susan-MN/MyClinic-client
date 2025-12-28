export interface User {
  username: string;
  email?: string;
  keycloakId?: string;
  role?: string;
  status?: string;
  profileComplete?: boolean;
}
