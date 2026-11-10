import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { createApolloCache } from '../../../lib/apollo';
import type { SearchState } from '../../../lib/searchParams';
import { searchMock, winesPage } from '../../../test/searchMocks';
import { SEARCH_WINES_QUERY } from './searchQuery';
import { useWineSearch } from './useWineSearch';

function renderSearch(mocks: MockLink.MockedResponse[], initial: SearchState = { q: 'pinot' }) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      {children}
    </MockedProvider>
  );
  return renderHook((state: SearchState) => useWineSearch(state), {
    wrapper,
    initialProps: initial,
  });
}

const failing = (message: string, after?: string): MockLink.MockedResponse => ({
  request: {
    query: SEARCH_WINES_QUERY,
    variables: (variables) => variables.after === after,
  },
  error: new Error(message),
});

const page = (total: number, after?: string): MockLink.MockedResponse => ({
  request: {
    query: SEARCH_WINES_QUERY,
    variables: (variables) => variables.after === after,
  },
  result: winesPage(total, 2, after),
});

describe('useWineSearch', () => {
  it('starts loading and then gives wines and the number of hits', async () => {
    const { result } = renderSearch([searchMock(() => 5).mock]);

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.wines.map((wine) => wine.name)).toEqual(['Vin 1', 'Vin 2']);
    expect(result.current.totalCount).toBe(5);
    expect(result.current.hasNextPage).toBe(true);
  });

  it('adds the next page without counting as a new search', async () => {
    const { result } = renderSearch([searchMock(() => 3).mock]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));

    await act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.wines).toHaveLength(3));
    expect(result.current.hasNextPage).toBe(false);
    expect(result.current.loading).toBe(false);
  });

  it('sends one request when load more is called twice in a row', async () => {
    const { mock, resolver } = searchMock(() => 5);
    const { result } = renderSearch([mock]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));
    resolver.mockClear();

    await act(async () => {
      await Promise.all([result.current.loadMore(), result.current.loadMore()]);
    });

    await waitFor(() => expect(result.current.wines).toHaveLength(4));
    expect(resolver).toHaveBeenCalledOnce();
  });

  it('does nothing when there are no more pages', async () => {
    const { mock, resolver } = searchMock(() => 2);
    const { result } = renderSearch([mock]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));
    resolver.mockClear();

    await act(() => result.current.loadMore());

    expect(resolver).not.toHaveBeenCalled();
  });

  it('starts from the first page for a new search', async () => {
    const { mock } = searchMock(({ search }) => (search === 'pinot' ? 3 : 1));
    const { result, rerender } = renderSearch([mock]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));
    await act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.wines).toHaveLength(3));

    rerender({ q: 'merlot' });

    await waitFor(() => expect(result.current.totalCount).toBe(1));
    expect(result.current.wines).toHaveLength(1);
  });

  it('keeps the old wines visible while a new search loads', async () => {
    const { mock } = searchMock(() => 2);
    const { result, rerender } = renderSearch([mock]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));

    rerender({ q: 'merlot' });

    expect(result.current.loading).toBe(true);
    expect(result.current.wines).toHaveLength(2);
  });

  it('uses the cache when the user returns to an earlier search', async () => {
    const { mock, resolver } = searchMock(() => 2);
    const { result, rerender } = renderSearch([mock]);
    await waitFor(() => expect(result.current.loading).toBe(false));
    rerender({ q: 'merlot' });
    await waitFor(() => expect(result.current.loading).toBe(false));
    resolver.mockClear();

    rerender({ q: 'pinot' });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(resolver).not.toHaveBeenCalled();
  });

  it('gives an error when the search fails, and refetch tries again', async () => {
    const { result } = renderSearch([failing('Network error'), page(1)]);

    await waitFor(() => expect(result.current.error?.message).toBe('Network error'));
    expect(result.current.wines).toEqual([]);

    act(() => result.current.refetch());

    await waitFor(() => expect(result.current.wines).toHaveLength(1));
    expect(result.current.error).toBeUndefined();
  });

  it('keeps the wines when load more fails, and can try again', async () => {
    const { result } = renderSearch([page(3), failing('Load failed', '2'), page(3, '2')]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));

    await act(() => result.current.loadMore());

    expect(result.current.loadMoreError?.message).toBe('Load failed');
    expect(result.current.error).toBeUndefined();
    expect(result.current.wines).toHaveLength(2);

    await act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.wines).toHaveLength(3));
    expect(result.current.loadMoreError).toBeUndefined();
  });

  it('forgets a load more error when the user searches for something else', async () => {
    const { result, rerender } = renderSearch([
      page(3),
      failing('Load failed', '2'),
      searchMock(() => 3).mock,
    ]);
    await waitFor(() => expect(result.current.wines).toHaveLength(2));
    await act(() => result.current.loadMore());
    expect(result.current.loadMoreError).toBeDefined();

    rerender({ q: 'merlot' });

    expect(result.current.loadMoreError).toBeUndefined();
  });
});
