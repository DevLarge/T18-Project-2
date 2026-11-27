import { useCallback, type ReactNode } from 'react';
import type { ApolloClient } from '@apollo/client';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import {
  LOGIN_AS_DEMO_MUTATION,
  LOGIN_MUTATION,
  LOGOUT_MUTATION,
  ME_QUERY,
  REGISTER_MUTATION,
  type MeData,
} from './api/authQueries';
import { authErrorMessage, describeAuthError, type AuthFailure } from './api/authMessages';
import { AuthContext, type AuthContextValue } from './AuthContext';

/**
 * After a login or logout, everything in the cache was fetched as someone else: `me`, and data
 * such as `myReview` and `myLists`. resetStore empties the cache and fetches the queries on the
 * page again, `me` included, now with the new session cookie. The server is the one that knows
 * who is logged in, so `me` is not written into the cache by hand.
 *
 * Not clearStore followed by writeQuery: clearStore also stops the cache from telling the queries
 * on the page about changes, so the header would keep showing the old user.
 */
async function startOver(client: ApolloClient) {
  // A query that fails to load again shows its own error, so the rejection needs no handling here.
  await client.resetStore().catch(() => undefined);
}

/**
 * Keeps the logged-in user for the whole app. The session itself lives in an httpOnly
 * cookie that JavaScript cannot read, so `me` is what tells us who is logged in.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useApolloClient();
  const { data, loading } = useQuery<MeData>(ME_QUERY);
  const [registerMutation] = useMutation(REGISTER_MUTATION);
  const [loginMutation] = useMutation(LOGIN_MUTATION);
  const [loginAsDemoMutation] = useMutation(LOGIN_AS_DEMO_MUTATION);
  const [logoutMutation] = useMutation(LOGOUT_MUTATION);

  /** Runs a login or register mutation, and starts the cache over as the new user. */
  const run = useCallback(
    async (mutate: () => Promise<unknown>): Promise<AuthFailure | null> => {
      try {
        await mutate();
        await startOver(client);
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
    register: (credentials) => run(() => registerMutation({ variables: { input: credentials } })),
    login: (credentials) => run(() => loginMutation({ variables: { input: credentials } })),
    loginAsDemo: () => run(() => loginAsDemoMutation()),
    logout: async (): Promise<string | null> => {
      try {
        await logoutMutation();
      } catch (error) {
        // The session cookie is httpOnly, so only the server can end the session.
        // If the request failed, the user is still logged in, and must be told.
        return authErrorMessage(error);
      }

      await startOver(client);
      return null;
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}
