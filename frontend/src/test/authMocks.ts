import type { MockLink } from '@apollo/client/testing';
import { ME_QUERY } from '../features/auth/api/authQueries';

/** A logged-in user, as `me` returns it. */
export const TEST_USER = {
  __typename: 'User',
  id: '1',
  username: 'kari',
  createdAt: '2026-11-19T12:00:00.000Z',
};

/**
 * Who is logged in, for tests that render AuthProvider. Answers every time `me` is asked for,
 * for tests where the page asks again (after a login, or when the session has ended).
 */
export function meMock(user: typeof TEST_USER | null = null): MockLink.MockedResponse {
  return {
    request: { query: ME_QUERY },
    result: { data: { me: user } },
    maxUsageCount: Number.POSITIVE_INFINITY,
  };
}
