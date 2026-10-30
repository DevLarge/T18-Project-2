import { useCallback, useEffect, useState } from 'react';
import type { LandingData } from '../../../lib/types';
import { mockLandingData } from './mockLanding';

/**
 * Samme form som Apollos `useQuery`-resultat (data / loading / error / refetch),
 * slik at komponentene ikke endres når backend kobles på.
 */
export interface LandingResult {
  data: LandingData | undefined;
  loading: boolean;
  error: Error | undefined;
  refetch: () => void;
}

export type LandingFetcher = () => Promise<LandingData>;

/** Midlertidig datakilde: eksempeldata med kunstig forsinkelse så lastetilstanden synes. */
export const mockFetcher: LandingFetcher = () =>
  new Promise((resolve) => setTimeout(() => resolve(mockLandingData), 250));

/*
 * BACKEND-WIRING (erstatt hele funksjonen):
 *
 *   import { useQuery } from '@apollo/client';
 *   import { LANDING_QUERY } from './landingQuery';
 *
 *   export function useLandingData(): LandingResult {
 *     const { data, loading, error, refetch } = useQuery(LANDING_QUERY);
 *     return { data: data?.landing, loading, error, refetch: () => void refetch() };
 *   }
 */
export function useLandingData(fetcher: LandingFetcher = mockFetcher): LandingResult {
  const [state, setState] = useState<Omit<LandingResult, 'refetch'>>({
    data: undefined,
    loading: true,
    error: undefined,
  });
  const [attempt, setAttempt] = useState(0);

  // State settes bare i async-callbackene (ikke synkront i effecten), jf.
  // react-hooks/set-state-in-effect. Lastetilstanden for nye forsøk settes i refetch.
  useEffect(() => {
    let cancelled = false;
    fetcher()
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: undefined });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({
            data: undefined,
            loading: false,
            error: error instanceof Error ? error : new Error(String(error)),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetcher, attempt]);

  const refetch = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: undefined }));
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, refetch };
}
