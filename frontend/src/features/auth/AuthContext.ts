import { createContext } from 'react';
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
  /** Returns a Norwegian message when it fails, and null when it worked. */
  register: (credentials: Credentials) => Promise<string | null>;
  login: (credentials: Credentials) => Promise<string | null>;
  logout: () => Promise<string | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
