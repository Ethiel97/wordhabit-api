import type { UserRole } from './user-role';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  role: UserRole;
}
