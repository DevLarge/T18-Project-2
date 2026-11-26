import { useQuery } from '@apollo/client/react';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { formatCountry } from '../../../lib/format';
import { toWineType } from '../../../lib/mapWine';
import type { WineType } from '../../../lib/types';
import { SUGGESTIONS_QUERY } from './suggestionsQuery';

/** Wait this long after the last key press before asking for suggestions. */
const DEBOUNCE_MS = 300;
/** One letter matches almost every wine, so suggestions start at two. */
export const MIN_LENGTH = 2;
export const SUGGESTION_COUNT = 5;

interface SuggestionsData {
  wines: {
    totalCount: number;
    edges: {
      node: {
        id: string;
        name: string;
        type: string;
        wineryName: string | null;
        country: string | null;
        countryCode: string | null;
      };
    }[];
  };
}

export interface WineSuggestion {
  id: string;
  name: string;
  type: WineType;
  /** «Frankrike · Produsent», or as much of it as the wine has. */
  details: string;
}

export interface WineSuggestionsResult {
  /** The text the suggestions are for. Lags behind what the user types, by the debounce. */
  term: string;
  wines: WineSuggestion[];
  totalCount: number | undefined;
  loading: boolean;
  error: Error | undefined;
}

export function useWineSuggestions(text: string): WineSuggestionsResult {
  const term = useDebouncedValue(text.trim().replace(/\s+/g, ' '), DEBOUNCE_MS);
  const skip = term.length < MIN_LENGTH;
  const { data, previousData, loading, error } = useQuery<SuggestionsData>(SUGGESTIONS_QUERY, {
    variables: { search: term, first: SUGGESTION_COUNT },
    skip,
  });

  // The old suggestions stay while the next ones load, so the list does not flicker.
  const result = skip ? undefined : (data ?? previousData);
  const wines = (result?.wines.edges ?? []).flatMap(({ node }): WineSuggestion[] => {
    const type = toWineType(node.type);
    if (!type) return [];
    const country = node.countryCode
      ? formatCountry(node.countryCode, node.country ?? '')
      : node.country;
    const details = [country, node.wineryName].filter(Boolean).join(' · ');
    return [{ id: node.id, name: node.name, type, details }];
  });

  return {
    term: skip ? '' : term,
    wines,
    totalCount: result?.wines.totalCount,
    loading: !skip && loading,
    error: skip ? undefined : error,
  };
}
