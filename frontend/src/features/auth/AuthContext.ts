import { createContext } from 'react';
import type { AuthFailure } from './api/authMessages';
import type { User } from './api/authQueries';

export interface Credentials {
  username: string;
  password: string;
}

export interface AuthContextValue {
  /** null when nobody is logged in. */
  user: User | null;
  /** True until we know whether anyone is logged in. */
  loading: boolean;
  /** Returns a Norwegian message (and the field it is about) when it fails, and null when it worked. */
  register: (credentials: Credentials) => Promise<AuthFailure | null>;
  login: (credentials: Credentials) => Promise<AuthFailure | null>;
  /** Logs in as the shared demo user, with no password. Answers like login. */
  loginAsDemo: () => Promise<AuthFailure | null>;
  /** Returns a Norwegian message when it fails, and null when it worked. */
  logout: () => Promise<string | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
