import { useQuery } from '@apollo/client/react';
import type { WineDetails } from '../../../lib/types';
import { toWineDetails, type ApiWineDetails } from './toWineDetails';
import { WINE_QUERY } from './wineQuery';

export interface WineResult {
  wine: WineDetails | null;
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
}

/**
 * Wine ids are positive integers. Other values in the URL can never match a wine, and a
 * number too large for the database would give a server error instead of "not found".
 */
const isWineId = (id: string) => /^\d{1,9}$/.test(id);

export function useWine(id: string): WineResult {
  const { data, loading, error, refetch } = useQuery<{ wine: ApiWineDetails | null }>(WINE_QUERY, {
    variables: { id },
    skip: !isWineId(id),
  });

  return {
    wine: data?.wine ? toWineDetails(data.wine) : null,
    loading,
    error,
    // A failed retry already shows up in `error`, so the rejected promise needs no handling.
    refetch: () => void refetch().catch(() => undefined),
  };
}
