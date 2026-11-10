import { toApiWineType } from '../../../lib/mapWine';
import type { AlcoholLevel, SearchState, SortOption } from '../../../lib/searchParams';

/** Number of wines per "Last inn flere". */
export const PAGE_SIZE = 24;

type ApiSort = 'TOP_RATED' | 'MOST_RATED' | 'NAME_ASC' | 'ABV_DESC';

const API_SORT: Record<SortOption, ApiSort> = {
  rating: 'TOP_RATED',
  reviews: 'MOST_RATED',
  name: 'NAME_ASC',
  alcohol: 'ABV_DESC',
};

/** The database stores alcohol with one decimal, so these ranges have no gaps. */
const ALCOHOL_RANGES: Record<AlcoholLevel, { minAbv?: number; maxAbv?: number }> = {
  low: { maxAbv: 11.9 },
  medium: { minAbv: 12, maxAbv: 14 },
  high: { minAbv: 14.1 },
};

export interface ApiWineFilter {
  types?: string[];
  countryCodes?: string[];
  grapes?: string[];
  harmonize?: string[];
  minRating?: number;
  minAbv?: number;
  maxAbv?: number;
}

export interface FilterVariables {
  search?: string;
  filter?: ApiWineFilter;
}

export interface SearchVariables extends FilterVariables {
  sort: ApiSort;
  first: number;
  after?: string;
}

/** The search and filters from the URL as variables, for both the results and the counts. */
export function toFilterVariables({
  q,
  types = [],
  countries = [],
  grapes = [],
  foods = [],
  minRating,
  alcohol,
}: SearchState): FilterVariables {
  const filter: ApiWineFilter = {
    ...(types.length > 0 && { types: types.map(toApiWineType) }),
    ...(countries.length > 0 && { countryCodes: countries }),
    ...(grapes.length > 0 && { grapes }),
    ...(foods.length > 0 && { harmonize: foods }),
    ...(minRating && { minRating }),
    ...(alcohol && ALCOHOL_RANGES[alcohol]),
  };

  return {
    ...(q && { search: q }),
    ...(Object.keys(filter).length > 0 && { filter }),
  };
}

/** Translates the search state from the URL to variables for SEARCH_WINES_QUERY. */
export function toSearchVariables(state: SearchState): SearchVariables {
  return {
    ...toFilterVariables(state),
    sort: API_SORT[state.sort ?? 'rating'],
    first: PAGE_SIZE,
  };
}
