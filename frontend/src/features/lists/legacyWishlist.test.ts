import { describe, expect, it } from 'vitest';
import { ApolloClient, ApolloLink } from '@apollo/client';
import { MockLink } from '@apollo/client/testing';
import { createApolloCache } from '../../lib/apollo';
import { SET_WINE_IN_LIST_MUTATION } from './api/listQueries';
import { importLegacyWishlist, LEGACY_WISHLIST_KEY, readLegacyWishlist } from './legacyWishlist';

const store = (value: string) => window.localStorage.setItem(LEGACY_WISHLIST_KEY, value);
const stored = () => window.localStorage.getItem(LEGACY_WISHLIST_KEY);

/** The API's answer when the wine is put on «Vil prøve»: an error, or the wine's lists. */
function answer(wineId: string, outcome: 'ok' | 'gone' | 'offline'): MockLink.MockedResponse {
  const request = {
    query: SET_WINE_IN_LIST_MUTATION,
    variables: { wineId, list: 'WANT_TO_TRY', inList: true },
  };
  if (outcome === 'offline') return { request, error: new TypeError('Failed to fetch') };
  if (outcome === 'gone') {
    return {
      request,
      result: {
        errors: [{ message: 'Wine not found.', extensions: { code: 'BAD_USER_INPUT' } }],
      },
    };
  }
  return {
    request,
    result: {
      data: { setWineInList: { __typename: 'Wine', id: wineId, myLists: ['WANT_TO_TRY'] } },
    },
  };
}

/** A client against fake answers. `sent` gets the wine ids in the order they were sent. */
function clientFor(mocks: MockLink.MockedResponse[]) {
  const sent: string[] = [];
  const recorder = new ApolloLink((operation, forward) => {
    sent.push(operation.variables.wineId as string);
    return forward(operation);
  });
  const client = new ApolloClient({
    link: ApolloLink.from([recorder, new MockLink(mocks)]),
    cache: createApolloCache(),
  });
  return { client, sent };
}

describe('readLegacyWishlist', () => {
  it('reads the wine ids in the stored order', () => {
    store('["100062","111427"]');
    expect(readLegacyWishlist()).toEqual(['100062', '111427']);
  });

  it.each(['{not json', '{"1":true}', '[1, null, "abc", "1e9"]'])(
    'treats %s as an empty list',
    (value) => {
      store(value);
      expect(readLegacyWishlist()).toEqual([]);
    },
  );
});

describe('importLegacyWishlist', () => {
  it('puts the wines on «Vil prøve» oldest first, and then removes the old list', async () => {
    store('["1","2"]');
    const { client, sent } = clientFor([answer('1', 'ok'), answer('2', 'ok')]);

    expect(await importLegacyWishlist(client, '9')).toEqual({ imported: 2, done: true });

    expect(sent).toEqual(['1', '2']);
    expect(stored()).toBeNull();
  });

  it('skips a wine that is no longer in the catalogue', async () => {
    store('["1","2"]');
    const { client } = clientFor([answer('1', 'gone'), answer('2', 'ok')]);

    expect(await importLegacyWishlist(client, '9')).toEqual({ imported: 1, done: true });
    expect(stored()).toBeNull();
  });

  it('keeps the old list for the next login when the connection fails', async () => {
    store('["1","2","3"]');
    const { client, sent } = clientFor([answer('1', 'ok'), answer('2', 'offline')]);

    expect(await importLegacyWishlist(client, '9')).toEqual({ imported: 1, done: false });

    expect(sent).toEqual(['1', '2']); // Stops at the first failure.
    expect(stored()).toBe('["1","2","3"]');
  });

  it('sends nothing when there is no old list', async () => {
    const { client, sent } = clientFor([]);
    expect(await importLegacyWishlist(client, '9')).toEqual({ imported: 0, done: true });
    expect(sent).toEqual([]);
  });
});
