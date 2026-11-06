import { useRef, useState } from 'react';
import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { toWineSummary, type ApiWine } from '../../../lib/mapWine';
import type { SearchState } from '../../../lib/searchParams';
import type { WineSummary } from '../../../lib/types';
import { SEARCH_WINES_QUERY } from './searchQuery';
import { toSearchVariables, type SearchVariables } from './searchVariables';

interface SearchQueryData {
  wines: {
    totalCount: number;
    edges: { cursor: string; node: ApiWine }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
}

export interface WineSearchResult {
  wines: WineSummary[];
  /** Number of hits across all pages. Undefined until the first response. */
  totalCount: number | undefined;
  /** A new search is on its way. The previous wines stay in `wines` until it arrives. */
  loading: boolean;
  loadingMore: boolean;
  error: Error | undefined;
  loadMoreError: Error | undefined;
  hasNextPage: boolean;
  loadMore: () => Promise<void>;
  refetch: () => void;
}

/** Searches the catalogue and loads more pages. The list itself lives in the Apollo cache. */
export function useWineSearch(state: SearchState): WineSearchResult {
  const variables = toSearchVariables(state);
  const { data, previousData, loading, error, networkStatus, fetchMore, refetch } = useQuery<
    SearchQueryData,
    SearchVariables
  >(SEARCH_WINES_QUERY, { variables });

  // A ref, because two quick clicks can both run before React renders again.
  const isFetchingMore = useRef(false);
  const [failedLoad, setFailedLoad] = useState<{ searchKey: string; error: Error }>();

  const searchKey = JSON.stringify(variables);
  const loadingMore = networkStatus === NetworkStatus.fetchMore;
  const newSearchLoading = loading && !loadingMore;
  const connection = (data ?? (error ? undefined : previousData))?.wines;
  const hasNextPage = !newSearchLoading && Boolean(connection?.pageInfo.hasNextPage);

  async function loadMore() {
    const after = connection?.pageInfo.endCursor;
    if (!hasNextPage || !after || isFetchingMore.current) return;

    isFetchingMore.current = true;
    try {
      await fetchMore({ variables: { after } });
      setFailedLoad(undefined);
    } catch (cause) {
      setFailedLoad({
        searchKey,
        error: cause instanceof Error ? cause : new Error(String(cause)),
      });
    } finally {
      isFetchingMore.current = false;
    }
  }

  return {
    wines: (connection?.edges ?? [])
      .map(({ node }) => toWineSummary(node))
      .filter((wine): wine is WineSummary => wine !== null),
    totalCount: connection?.totalCount,
    loading: newSearchLoading,
    loadingMore,
    error,
    loadMoreError: failedLoad?.searchKey === searchKey ? failedLoad.error : undefined,
    hasNextPage,
    loadMore,
    // A failed retry already shows up in `error`, so the rejected promise needs no handling.
    refetch: () => void refetch().catch(() => undefined),
  };
}
