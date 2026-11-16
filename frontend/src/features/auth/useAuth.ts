import { use } from 'react';
import { AuthContext, type AuthContextValue } from './AuthContext';
import type { User } from './api/authQueries';

/** The logged-in user, or null. */
export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/** For pages behind RequireAuth, where there is always a user. */
export function useAuthenticatedUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useAuthenticatedUser must be used inside RequireAuth');
  return user;
}
