import { useCallback, type ReactNode } from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import {
  LOGIN_MUTATION,
  LOGOUT_MUTATION,
  ME_QUERY,
  REGISTER_MUTATION,
  type MeData,
  type User,
} from './api/authQueries';
import { authErrorMessage, describeAuthError, type AuthFailure } from './api/authMessages';
import { AuthContext, type AuthContextValue, type Credentials } from './AuthContext';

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
    ): Promise<AuthFailure | null> => {
      try {
        const result = await mutate({ variables: { input: credentials } });
        const user = (result.data as Record<string, User> | null)?.[field] ?? null;
        client.writeQuery({ query: ME_QUERY, data: { me: user } });
        // Data such as `myReview` was fetched as a visitor. Starting the cache over, like after
        // logout, means no page shows another person's (or nobody's) data after a login.
        await client.resetStore().catch(() => undefined);
        return null;
      } catch (error) {
        return describeAuthError(error);
      }
    },
    [client],
  );

  const value: AuthContextValue = {
    user: data?.me ?? null,
    loading,
    register: (credentials) => run(registerMutation, credentials, 'register'),
    login: (credentials) => run(loginMutation, credentials, 'login'),
    logout: async (): Promise<string | null> => {
      try {
        await logoutMutation();
      } catch (error) {
        // The session cookie is httpOnly, so only the server can end the session.
        // If the request failed, the user is still logged in, and must be told.
        return authErrorMessage(error);
      }

      // The server has cleared the cookie. Everything cached was fetched as that
      // user, so the store starts over.
      client.writeQuery({ query: ME_QUERY, data: { me: null } });
      await client.resetStore().catch(() => undefined);
      return null;
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}
