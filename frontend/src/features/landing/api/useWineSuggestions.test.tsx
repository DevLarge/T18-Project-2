import { describe, expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing/react';
import type { ReactNode } from 'react';
import { createApolloCache } from '../../../lib/apollo';
import { SUGGESTIONS_QUERY } from './suggestionsQuery';
import { SUGGESTION_COUNT, useWineSuggestions } from './useWineSuggestions';

const node = (id: string, type: string, country: string | null, countryCode: string | null) => ({
  __typename: 'Wine',
  id,
  name: `Vin ${id}`,
  type,
  wineryName: 'Gården',
  country,
  countryCode,
});

/** The hook after the API has answered a search for «vin» with these wines. */
async function suggestionsFor(nodes: ReturnType<typeof node>[]) {
  const mocks = [
    {
      request: {
        query: SUGGESTIONS_QUERY,
        variables: { search: 'vin', first: SUGGESTION_COUNT },
      },
      result: {
        data: {
          wines: {
            __typename: 'WineConnection',
            totalCount: nodes.length,
            edges: nodes.map((wine) => ({ __typename: 'WineEdge', node: wine })),
          },
        },
      },
    },
  ];
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      {children}
    </MockedProvider>
  );
  const { result } = renderHook(() => useWineSuggestions('vin'), { wrapper });
  await waitFor(() => expect(result.current.totalCount).toBe(nodes.length));
  return result.current.wines;
}

describe('useWineSuggestions', () => {
  it('leaves out a wine of a type the app does not know', async () => {
    const wines = await suggestionsFor([
      node('1', 'Orange', null, null),
      node('2', 'Red', null, null),
    ]);

    expect(wines.map((wine) => wine.id)).toEqual(['2']);
  });

  it('names the country from its code when the wine has no country name', async () => {
    const wines = await suggestionsFor([node('1', 'Red', null, 'FR')]);

    expect(wines[0].details).toBe('Frankrike · Gården');
  });
});
