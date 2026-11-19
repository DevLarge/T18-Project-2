import { vi } from 'vitest';
import type { MockLink } from '@apollo/client/testing';
import type { ApiWine } from '../lib/mapWine';
import { FILTER_OPTIONS_QUERY } from '../features/search/api/filterOptionsQuery';
import { SEARCH_WINES_QUERY } from '../features/search/api/searchQuery';

/** Variables a test can read back to see what was sent to the API. */
export interface SentVariables {
  search?: string;
  after?: string;
  filter?: { types?: string[] };
}

const wine = (id: number): ApiWine & { __typename: string } => ({
  __typename: 'Wine',
  id: String(id),
  name: `Vin ${id}`,
  type: 'Red',
  grapes: ['Pinot Noir'],
  country: 'France',
  countryCode: 'FR',
  wineryName: 'Produsent',
  communityRating: 4,
  communityRatingCount: 10,
  myLists: [],
});

/** One page from a catalogue of `total` wines, in the same shape as the API. */
export function winesPage(total: number, pageSize: number, after?: string) {
  const start = after ? Number(after) : 0;
  const end = Math.min(start + pageSize, total);
  const ids = Array.from({ length: end - start }, (_, i) => start + i + 1);
  return {
    data: {
      wines: {
        __typename: 'WineConnection',
        totalCount: total,
        edges: ids.map((id) => ({
          __typename: 'WineEdge',
          cursor: String(id),
          node: wine(id),
        })),
        pageInfo: {
          __typename: 'PageInfo',
          hasNextPage: end < total,
          endCursor: ids.length ? String(end) : null,
        },
      },
    },
  };
}

/** A mock that answers every search. `totalFor` decides how many wines a search has. */
export function searchMock(totalFor: (variables: SentVariables) => number, pageSize = 2) {
  const resolver = vi.fn((variables: SentVariables) =>
    winesPage(totalFor(variables), pageSize, variables.after),
  );
  const mock: MockLink.MockedResponse = {
    request: { query: SEARCH_WINES_QUERY, variables: () => true },
    result: (variables) => resolver(variables as SentVariables),
    maxUsageCount: Number.POSITIVE_INFINITY,
  };
  return { mock, resolver };
}

const option = (value: string, count: number) => ({
  __typename: 'FilterOption',
  value,
  label: value,
  count,
});

/** A mock for the filter panel. The eight grapes are enough to need "Vis alle". */
export function filterOptionsMock({ fails = false } = {}) {
  const mock: MockLink.MockedResponse = {
    request: { query: FILTER_OPTIONS_QUERY, variables: () => true },
    maxUsageCount: Number.POSITIVE_INFINITY,
    ...(fails
      ? { error: new Error('Filtre nede') }
      : {
          result: {
            data: {
              filterOptions: {
                __typename: 'FilterOptions',
                types: [option('Red', 53), option('White', 19)],
                countries: [option('IT', 25), option('FR', 19)],
                grapes: Array.from({ length: 8 }, (_, i) => option(`Drue${i + 1}`, 9 - i)),
                harmonize: [option('Beef', 53)],
              },
            },
          },
        }),
  };
  return { mock };
}
