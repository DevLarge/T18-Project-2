import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ApolloClient, ApolloLink } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { MockLink } from '@apollo/client/testing';
import type { ReactNode } from 'react';
import { createApolloCache } from '../../../lib/apollo';
import { MY_REVIEWS_QUERY, REVIEWS_PAGE_SIZE } from './myReviewsQuery';
import { useMyReviews } from './useMyReviews';

/** One page with one review. */
function page(
  id: string,
  hasNextPage: boolean,
  after?: string,
  delay?: number,
): MockLink.MockedResponse {
  return {
    request: {
      query: MY_REVIEWS_QUERY,
      variables: { first: REVIEWS_PAGE_SIZE, order: 'NEWEST', ...(after && { after }) },
    },
    delay,
    result: {
      data: {
        me: {
          __typename: 'User',
          id: '1',
          reviews: {
            __typename: 'ReviewConnection',
            totalCount: 2,
            edges: [
              {
                __typename: 'ReviewEdge',
                cursor: id,
                node: {
                  __typename: 'Review',
                  id,
                  rating: 4,
                  comment: null,
                  createdAt: '2026-11-20T12:00:00.000Z',
                  updatedAt: '2026-11-20T12:00:00.000Z',
                  wine: { __typename: 'Wine', id, name: `Vin ${id}`, type: 'Red' },
                },
              },
            ],
            pageInfo: { __typename: 'PageInfo', hasNextPage, endCursor: id },
          },
        },
      },
    },
  };
}

/** The hook with a fake API, and the variables of every request it sends. */
function renderReviews(mocks: MockLink.MockedResponse[]) {
  const sent: Record<string, unknown>[] = [];
  const recorder = new ApolloLink((operation, forward) => {
    sent.push(operation.variables);
    return forward(operation);
  });
  const client = new ApolloClient({
    link: ApolloLink.from([recorder, new MockLink(mocks)]),
    cache: createApolloCache(),
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  );
  const view = renderHook(() => useMyReviews('NEWEST'), { wrapper });
  return { ...view, sent };
}

describe('useMyReviews', () => {
  it('asks for nothing more when there is no next page', async () => {
    const { result, sent } = renderReviews([page('1', false)]);
    await waitFor(() => expect(result.current.reviews).toHaveLength(1));

    await act(() => result.current.loadMore());

    expect(sent).toHaveLength(1);
  });

  it('ignores a second «Last inn flere» while the next page is on its way', async () => {
    const { result, sent } = renderReviews([page('1', true), page('2', false, '1', 20)]);
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => Promise.all([result.current.loadMore(), result.current.loadMore()]));

    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    expect(sent).toHaveLength(2);
  });

  it('fetches the reviews again on refetch', async () => {
    const { result, sent } = renderReviews([page('1', false), page('2', false)]);
    await waitFor(() => expect(result.current.reviews).toHaveLength(1));

    act(() => result.current.refetch());

    await waitFor(() => expect(result.current.reviews[0].id).toBe('2'));
    expect(sent).toHaveLength(2);
  });

  it('reports a failed refetch as an error, without an unhandled rejection', async () => {
    const { result } = renderReviews([
      page('1', false),
      {
        request: {
          query: MY_REVIEWS_QUERY,
          variables: { first: REVIEWS_PAGE_SIZE, order: 'NEWEST' },
        },
        error: new TypeError('Failed to fetch'),
      },
    ]);
    await waitFor(() => expect(result.current.reviews).toHaveLength(1));

    act(() => result.current.refetch());

    await waitFor(() => expect(result.current.error?.message).toBe('Failed to fetch'));
  });

  it('keeps the loaded reviews and reports a failed «Last inn flere», until a retry works', async () => {
    const { result } = renderReviews([
      page('1', true),
      {
        request: {
          query: MY_REVIEWS_QUERY,
          variables: { first: REVIEWS_PAGE_SIZE, order: 'NEWEST', after: '1' },
        },
        error: new TypeError('Failed to fetch'),
      },
      page('2', false, '1'),
    ]);
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.loadMoreError?.message).toBe('Failed to fetch'));
    expect(result.current.reviews).toHaveLength(1);

    await act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    expect(result.current.loadMoreError).toBeUndefined();
  });
});
