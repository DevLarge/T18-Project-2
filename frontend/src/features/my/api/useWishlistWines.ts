import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { useWishlistIds } from '../../../hooks/useWishlist';
import { toWineSummary } from '../../../lib/mapWine';
import type { WineSummary } from '../../../lib/types';
import { wishlistQuery, wishlistVariables, type WishlistData } from './wishlistQuery';

export interface WishlistResult {
  wines: WineSummary[];
  /** How many wines are on the list, also before they are loaded. */
  savedCount: number;
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
}

/** The wines on the «Vil prøve» list, fetched in one request. */
export function useWishlistWines(): WishlistResult {
  const ids = useWishlistIds();
  // useWishlistIds gives a new array every render, so the query is rebuilt from the ids as text.
  const key = ids.join(',');

  // A new query object on every render would make Apollo fetch again in a loop.
  const query = useMemo(() => wishlistQuery(key ? key.split(',') : []), [key]);

  const { data, loading, error, refetch } = useQuery<WishlistData>(query, {
    variables: wishlistVariables(ids),
    skip: ids.length === 0,
  });

  const wines = ids
    .map((_, index) => data?.[`wine${index}`])
    .filter((wine) => wine != null)
    .map(toWineSummary)
    .filter((wine): wine is WineSummary => wine !== null);

  return {
    wines,
    savedCount: ids.length,
    loading,
    error,
    refetch: () => void refetch().catch(() => undefined),
  };
}
