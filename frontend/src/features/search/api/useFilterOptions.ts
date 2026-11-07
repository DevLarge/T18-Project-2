import { useQuery } from '@apollo/client/react';
import type { SearchState } from '../../../lib/searchParams';
import { FILTER_OPTIONS_QUERY } from './filterOptionsQuery';
import { toFilterVariables, type FilterVariables } from './searchVariables';
import { toFilterGroups, type FilterGroup, type FilterOptionsData } from './toFilterGroups';

export interface FilterOptionsResult {
  groups: FilterGroup[];
  error: Error | undefined;
}

/** The old counts stay until the new ones arrive, so the panel does not jump between choices. */
export function useFilterOptions(state: SearchState): FilterOptionsResult {
  const { data, previousData, error } = useQuery<FilterOptionsData, FilterVariables>(
    FILTER_OPTIONS_QUERY,
    { variables: toFilterVariables(state) },
  );

  return { groups: toFilterGroups(data ?? previousData, state), error };
}
