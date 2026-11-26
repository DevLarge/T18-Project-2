import { useRef, useState } from 'react';
import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { toWineSummary } from '../../../lib/mapWine';
import type { WineSummary } from '../../../lib/types';
import type { WineListName } from '../../../lib/wineLists';
import { MY_WINE_LIST_QUERY, type MyWineListData, type WineListSort } from './myWineListQuery';

/** How many wines one page of a list has: the same as a page of search results. */
export const LIST_PAGE_SIZE = 24;

export interface MyWineListResult {
  wines: WineSummary[];
  /** How many wines the whole list has, also those not loaded yet. Undefined until loaded. */
  totalCount: number | undefined;
  /** The first page is on its way. */
  loading: boolean;
  loadingMore: boolean;
  hasNextPage: boolean;
  error: Error | undefined;
  loadMoreError: Error | undefined;
  loadMore: () => Promise<void>;
  refetch: () => void;
}

/**
 * The variables for the first page of a list. NEWEST is the API's default and is left out, so
 * the newest first is stored in the same place in the cache as the lists on «Min side», which
 * ask without a sort. Each other order has its own place (keyArgs for User.wines in lib/apollo.ts).
 */
function listVariables(list: WineListName, sort: WineListSort) {
  return { list, ...(sort !== 'NEWEST' && { sort }), first: LIST_PAGE_SIZE };
}

/**
 * The logged-in user's wines on one list in one order, one page at a time. The pages are kept
 * together in the cache (User.wines in lib/apollo.ts), and a change made with the list buttons
 * updates them at once (updateListPages).
 */
export function useMyWineList(list: WineListName, sort: WineListSort = 'NEWEST'): MyWineListResult {
  const { data, error, networkStatus, fetchMore, refetch } = useQuery<MyWineListData>(
    MY_WINE_LIST_QUERY,
    {
      variables: listVariables(list, sort),
      // «Min side» keeps the first four wines of each list in the same place in the cache. Show
      // those at once, but always ask for a whole page too, so a list of six shows all six.
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    },
  );
  const isFetchingMore = useRef(false);
  const [loadMoreError, setLoadMoreError] = useState<Error>();

  const connection = data?.me?.wines;
  const loadingMore = networkStatus === NetworkStatus.fetchMore;

  async function loadMore() {
    const after = connection?.pageInfo.endCursor;
    if (!connection?.pageInfo.hasNextPage || !after || isFetchingMore.current) return;

    isFetchingMore.current = true;
    try {
      await fetchMore({ variables: { after } });
      setLoadMoreError(undefined);
    } catch (cause) {
      // The pages already loaded stay. The page offers to try the next one again.
      setLoadMoreError(cause instanceof Error ? cause : new Error(String(cause)));
    } finally {
      isFetchingMore.current = false;
    }
  }

  return {
    wines: (connection?.edges ?? [])
      .map(({ node }) => toWineSummary(node))
      .filter((wine): wine is WineSummary => wine !== null),
    totalCount: connection?.totalCount,
    // Only the first load: with wines from the cache on the page, the page is not loading.
    loading: networkStatus === NetworkStatus.loading && !connection,
    loadingMore,
    hasNextPage: Boolean(connection?.pageInfo.hasNextPage),
    error,
    loadMoreError,
    loadMore,
    refetch: () => void refetch().catch(() => undefined),
  };
}
