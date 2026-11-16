import { useQuery } from '@apollo/client/react';
import { SEARCH_WINES_QUERY } from '../../search/api/searchQuery';
import { toApiWineType, toWineSummary, type ApiWine } from '../../../lib/mapWine';
import type { WineDetails, WineSummary } from '../../../lib/types';

/** How many wines to show. We ask for more, since the wine itself is in the result. */
const SHOW = 4;

interface SearchData {
  wines: { edges: { node: ApiWine }[] };
}

/**
 * Wines like this one: the same grape when we know it, otherwise the same type.
 * Uses the search query, so the database does the work and nothing new is needed in the API.
 */
export function useSimilarWines(wine: WineDetails | null): WineSummary[] {
  const grape = wine?.grapes[0];
  const filter = grape ? { grapes: [grape] } : wine ? { types: [toApiWineType(wine.type)] } : null;

  const { data } = useQuery<SearchData>(SEARCH_WINES_QUERY, {
    variables: { filter, sort: 'TOP_RATED', first: SHOW + 1 },
    skip: !filter,
  });

  return (data?.wines.edges ?? [])
    .map(({ node }) => toWineSummary(node))
    .filter((similar): similar is WineSummary => similar !== null && similar.id !== wine?.id)
    .slice(0, SHOW);
}
