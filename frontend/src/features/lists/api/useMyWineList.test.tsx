import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ApolloClient, ApolloLink } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { MockLink } from '@apollo/client/testing';
import type { ReactNode } from 'react';
import { createApolloCache } from '../../../lib/apollo';
import { MY_WINE_LIST_QUERY } from './myWineListQuery';
import { LIST_PAGE_SIZE, useMyWineList } from './useMyWineList';

/** An empty list, as the API sends it. */
const emptyList: MockLink.MockedResponse = {
  request: { query: MY_WINE_LIST_QUERY, variables: { list: 'TRIED', first: LIST_PAGE_SIZE } },
  result: {
    data: {
      me: {
        __typename: 'User',
        id: '1',
        wines: {
          __typename: 'WineConnection',
          totalCount: 0,
          edges: [],
          pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
        },
      },
    },
  },
};

/** The hook with a fake API, and the name of every request it sends. */
function renderList(mocks: MockLink.MockedResponse[]) {
  const sent: string[] = [];
  const recorder = new ApolloLink((operation, forward) => {
    sent.push(operation.operationName ?? '');
    return forward(operation);
  });
  const client = new ApolloClient({
    link: ApolloLink.from([recorder, new MockLink(mocks)]),
    cache: createApolloCache(),
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  );
  const view = renderHook(() => useMyWineList('TRIED'), { wrapper });
  return { ...view, sent };
}

describe('useMyWineList', () => {
  it('asks for nothing more when there is no next page', async () => {
    const { result, sent } = renderList([emptyList]);
    await waitFor(() => expect(result.current.totalCount).toBe(0));

    await act(() => result.current.loadMore());

    expect(sent).toHaveLength(1);
  });

  it('reports a failed refetch as an error, without an unhandled rejection', async () => {
    const { result, sent } = renderList([
      emptyList,
      { request: emptyList.request, error: new TypeError('Failed to fetch') },
    ]);
    await waitFor(() => expect(result.current.totalCount).toBe(0));

    act(() => result.current.refetch());

    await waitFor(() => expect(result.current.error?.message).toBe('Failed to fetch'));
    expect(sent).toHaveLength(2);
  });
});
