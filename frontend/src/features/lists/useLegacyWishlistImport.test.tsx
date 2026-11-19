import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { createApolloCache } from '../../lib/apollo';
import { meMock, TEST_USER } from '../../test/authMocks';
import { AuthReady } from '../../test/AuthReady';
import { AuthProvider } from '../auth/AuthProvider';
import { SET_WINE_IN_LIST_MUTATION } from './api/listQueries';
import { LEGACY_WISHLIST_KEY } from './legacyWishlist';
import { useLegacyWishlistImport } from './useLegacyWishlistImport';

function Importer() {
  useLegacyWishlistImport();
  return null;
}

function setup(user: typeof TEST_USER | null) {
  const sent = vi.fn();
  const mock: MockLink.MockedResponse = {
    request: {
      query: SET_WINE_IN_LIST_MUTATION,
      variables: { wineId: '100062', list: 'WANT_TO_TRY', inList: true },
    },
    result: () => {
      sent();
      return {
        data: { setWineInList: { __typename: 'Wine', id: '100062', myLists: ['WANT_TO_TRY'] } },
      };
    },
    maxUsageCount: 2, // So a second import would be seen, not refused.
  };
  render(
    <MockedProvider mocks={[meMock(user), mock]} cache={createApolloCache()}>
      <AuthProvider>
        <Importer />
        <Importer />
        <AuthReady />
      </AuthProvider>
    </MockedProvider>,
  );
  return { sent };
}

describe('useLegacyWishlistImport', () => {
  it('moves the old list to the logged-in user once, also when used twice', async () => {
    window.localStorage.setItem(LEGACY_WISHLIST_KEY, '["100062"]');
    const { sent } = setup(TEST_USER);

    await waitFor(() => expect(window.localStorage.getItem(LEGACY_WISHLIST_KEY)).toBeNull());
    expect(sent).toHaveBeenCalledOnce();
  });

  it('leaves the old list alone for a visitor', async () => {
    window.localStorage.setItem(LEGACY_WISHLIST_KEY, '["100062"]');
    const { sent } = setup(null);

    await screen.findByTestId('auth-ready');
    expect(window.localStorage.getItem(LEGACY_WISHLIST_KEY)).toBe('["100062"]');
    expect(sent).not.toHaveBeenCalled();
  });
});
