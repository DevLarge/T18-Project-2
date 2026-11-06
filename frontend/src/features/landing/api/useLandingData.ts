import { useQuery } from '@apollo/client/react';
import type { LandingData } from '../../../lib/types';
import { LANDING_QUERY } from './landingQuery';
import { toLandingData, type LandingQueryData } from './toLandingData';

export interface LandingResult {
  data: LandingData | undefined;
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
}

/** Fetches the landing page data. The Apollo cache avoids a new request when the user returns. */
export function useLandingData(): LandingResult {
  const { data, loading, error, refetch } = useQuery<LandingQueryData>(LANDING_QUERY);

  return {
    data: data ? toLandingData(data) : undefined,
    loading,
    error,
    // A failed retry already shows up in `error`, so the rejected promise needs no handling.
    refetch: () => void refetch().catch(() => undefined),
  };
}
