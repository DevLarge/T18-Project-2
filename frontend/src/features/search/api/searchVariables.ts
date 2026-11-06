import { toApiWineType } from '../../../lib/mapWine';
import type { SearchState, SortOption } from '../../../lib/searchParams';

/** Number of wines per "Last inn flere". */
export const PAGE_SIZE = 24;

type ApiSort = 'TOP_RATED' | 'MOST_RATED' | 'NAME_ASC';

/** The API has no relevance ranking yet, so the default order is the top rated wines. */
const API_SORT: Record<SortOption, ApiSort> = {
  relevance: 'TOP_RATED',
  rating: 'TOP_RATED',
  reviews: 'MOST_RATED',
  name: 'NAME_ASC',
};

export interface SearchVariables {
  search?: string;
  filter?: {
    types?: string[];
    countryCodes?: string[];
    grapes?: string[];
    harmonize?: string[];
  };
  sort: ApiSort;
  first: number;
  after?: string;
}

/** Translates the search state from the URL to variables for SEARCH_WINES_QUERY. */
export function toSearchVariables({
  q,
  type,
  country,
  grape,
  food,
  sort = 'relevance',
}: SearchState): SearchVariables {
  const filter = {
    ...(type && { types: [toApiWineType(type)] }),
    ...(country && { countryCodes: [country] }),
    ...(grape && { grapes: [grape] }),
    ...(food && { harmonize: [food] }),
  };

  return {
    ...(q && { search: q }),
    ...(Object.keys(filter).length > 0 && { filter }),
    sort: API_SORT[sort],
    first: PAGE_SIZE,
  };
}
