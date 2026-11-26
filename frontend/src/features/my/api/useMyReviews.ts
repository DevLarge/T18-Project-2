import { useRef, useState } from 'react';
import { NetworkStatus } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import {
  MY_REVIEWS_QUERY,
  REVIEWS_PAGE_SIZE,
  type MyReview,
  type MyReviewsData,
  type ReviewOrder,
} from './myReviewsQuery';

export interface MyReviewsResult {
  reviews: MyReview[];
  /** Undefined until loaded. */
  totalCount: number | undefined;
  loading: boolean;
  loadingMore: boolean;
  hasNextPage: boolean;
  error: Error | undefined;
  loadMoreError: Error | undefined;
  loadMore: () => Promise<void>;
  refetch: () => void;
}

/**
 * The logged-in user's reviews in one order, optionally only those that match `search`, with
 * «Last inn flere». A blank search is left out of the request, so the reviews without a search
 * are stored in the same place in the cache as on «Min side».
 */
export function useMyReviews(order: ReviewOrder, search = ''): MyReviewsResult {
  const { data, error, networkStatus, fetchMore, refetch } = useQuery<MyReviewsData>(
    MY_REVIEWS_QUERY,
    {
      variables: { first: REVIEWS_PAGE_SIZE, order, ...(search && { search }) },
      // «Min side» keeps the newest reviews in the same place in the cache. Show those at once,
      // but always ask for a whole page too, like the list pages.
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    },
  );
  const isFetchingMore = useRef(false);
  // A failure belongs to the order and search it happened in, not to the others.
  const shown = `${order}:${search}`;
  const [failedLoad, setFailedLoad] = useState<{ shown: string; error: Error }>();
  const connection = data?.me?.reviews;

  async function loadMore() {
    const after = connection?.pageInfo.endCursor;
    if (!connection?.pageInfo.hasNextPage || !after || isFetchingMore.current) return;

    isFetchingMore.current = true;
    try {
      await fetchMore({ variables: { after } });
      setFailedLoad(undefined);
    } catch (cause) {
      // The reviews already loaded stay. The page offers to try the next page again.
      setFailedLoad({ shown, error: cause instanceof Error ? cause : new Error(String(cause)) });
    } finally {
      isFetchingMore.current = false;
    }
  }

  return {
    reviews: connection?.edges.map((edge) => edge.node) ?? [],
    totalCount: connection?.totalCount,
    loading: networkStatus === NetworkStatus.loading && !connection,
    loadingMore: networkStatus === NetworkStatus.fetchMore,
    hasNextPage: Boolean(connection?.pageInfo.hasNextPage),
    error,
    loadMoreError: failedLoad?.shown === shown ? failedLoad.error : undefined,
    loadMore,
    refetch: () => void refetch().catch(() => undefined),
  };
}
