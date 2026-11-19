import { useQuery } from '@apollo/client/react';
import type { SearchState } from '../../../lib/searchParams';
import { FILTER_OPTIONS_QUERY } from './filterOptionsQuery';
import { toFilterVariables, type FilterVariables } from './searchVariables';
import { toFilterGroups, type FilterGroup, type FilterOptionsData } from './toFilterGroups';

export interface FilterOptionsResult {
  groups: FilterGroup[];
  error: Error | undefined;
  refetch: () => void;
}

/**
 * The old counts stay until the new ones arrive, so the panel does not jump between choices.
 * The counts follow the URL (`state`), while what is ticked follows what the user just chose (`shown`).
 */
export function useFilterOptions(
  state: SearchState,
  shown: SearchState = state,
): FilterOptionsResult {
  const { data, previousData, error, refetch } = useQuery<FilterOptionsData, FilterVariables>(
    FILTER_OPTIONS_QUERY,
    { variables: toFilterVariables(state) },
  );

  return {
    groups: toFilterGroups(data ?? previousData, shown),
    error,
    // A failed retry already shows up in `error`, so the rejected promise needs no handling.
    refetch: () => void refetch().catch(() => undefined),
  };
}
