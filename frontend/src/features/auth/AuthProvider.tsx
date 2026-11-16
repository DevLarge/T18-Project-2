import { createContext, use, useCallback, type ReactNode } from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import {
  LOGIN_MUTATION,
  LOGOUT_MUTATION,
  ME_QUERY,
  REGISTER_MUTATION,
  type MeData,
  type User,
} from './api/authQueries';
import { authErrorMessage } from './api/authMessages';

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
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Keeps the logged-in user for the whole app. The session itself lives in an httpOnly
 * cookie that JavaScript cannot read, so `me` is what tells us who is logged in.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useApolloClient();
  const { data, loading } = useQuery<MeData>(ME_QUERY);
  const [registerMutation] = useMutation(REGISTER_MUTATION);
  const [loginMutation] = useMutation(LOGIN_MUTATION);
  const [logoutMutation] = useMutation(LOGOUT_MUTATION);

  /** Runs a mutation and writes the new user into the cache, so the whole app sees it. */
  const run = useCallback(
    async (
      mutate: typeof loginMutation,
      credentials: Credentials,
      field: 'login' | 'register',
    ): Promise<string | null> => {
      try {
        const result = await mutate({ variables: { input: credentials } });
        const user = (result.data as Record<string, User> | null)?.[field] ?? null;
        client.writeQuery({ query: ME_QUERY, data: { me: user } });
        return null;
      } catch (error) {
        return authErrorMessage(error);
      }
    },
    [client],
  );

  const value: AuthContextValue = {
    user: data?.me ?? null,
    loading,
    register: (credentials) => run(registerMutation, credentials, 'register'),
    login: (credentials) => run(loginMutation, credentials, 'login'),
    logout: async () => {
      try {
        await logoutMutation();
      } finally {
        // Whatever the server said, this browser is logged out. Everything cached
        // was fetched as the old user, so the store starts over.
        client.writeQuery({ query: ME_QUERY, data: { me: null } });
        await client.resetStore();
      }
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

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