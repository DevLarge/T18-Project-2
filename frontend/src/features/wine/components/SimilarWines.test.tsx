import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../../lib/apollo';
import { AuthProvider } from '../../auth/AuthProvider';
import { meMock } from '../../../test/authMocks';
import type { WineDetails } from '../../../lib/types';
import { SEARCH_WINES_QUERY } from '../../search/api/searchQuery';
import { SimilarWines } from './SimilarWines';

const WINE: WineDetails = {
  id: '100062',
  name: 'Origem Merlot',
  winery: 'Casa Valduga',
  country: 'Brasil',
  type: 'RED',
  grapes: ['Merlot', 'Tannat'],
  community: { average: 4.1, count: 12 },
  students: null,
  region: 'Vale dos Vinhedos',
  abv: 13,
  body: 'Fyldig',
  acidity: 'Middels',
  style: null,
  foods: [],
  vintages: null,
  website: null,
};

const apiWine = (id: string, name: string) => ({
  __typename: 'Wine',
  id,
  name,
  type: 'Red',
  grapes: ['Merlot'],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Produsent',
  communityRating: 4,
  communityRatingCount: 10,
  myLists: [],
});

/** One answer to the query the section sends for a wine with Merlot. */
function similar(wines: { id: string; name: string }[]): MockLink.MockedResponse {
  return {
    request: {
      query: SEARCH_WINES_QUERY,
      variables: { filter: { grapes: ['Merlot'] }, sort: 'TOP_RATED', first: 5 },
    },
    result: {
      data: {
        wines: {
          __typename: 'WineConnection',
          totalCount: wines.length,
          edges: wines.map(({ id, name }) => ({
            __typename: 'WineEdge',
            cursor: id,
            node: apiWine(id, name),
          })),
          pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
        },
      },
    },
  };
}

function renderSimilar(mocks: MockLink.MockedResponse[], wine = WINE) {
  return render(
    <MockedProvider mocks={[...mocks, meMock()]} cache={createApolloCache()}>
      <MemoryRouter>
        {/* The wine cards have list buttons, which need to know who is logged in. */}
        <AuthProvider>
          <SimilarWines wine={wine} />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
}

const list = () => screen.findByRole('list', { name: 'Liknende viner' });

describe('SimilarWines', () => {
  it('shows wines with the same grape, and names the grape', async () => {
    renderSimilar([
      similar([
        { id: '1', name: 'Chianti' },
        { id: '2', name: 'Barolo' },
      ]),
    ]);

    expect(within(await list()).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Andre viner med Merlot.')).toBeInTheDocument();
  });

  it('never shows the wine the user is already looking at', async () => {
    renderSimilar([
      similar([
        { id: '100062', name: 'Origem Merlot' },
        { id: '1', name: 'Chianti' },
      ]),
    ]);

    const items = within(await list()).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Origem Merlot' })).not.toBeInTheDocument();
  });

  it('shows at most four wines', async () => {
    renderSimilar([similar(['1', '2', '3', '4', '5'].map((id) => ({ id, name: `Vin ${id}` })))]);

    expect(within(await list()).getAllByRole('listitem')).toHaveLength(4);
  });

  it('shows nothing when there are no similar wines', () => {
    const { container } = renderSimilar([similar([])]);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows nothing when the request fails, since this is extra', async () => {
    const { container } = renderSimilar([
      {
        request: {
          query: SEARCH_WINES_QUERY,
          variables: { filter: { grapes: ['Merlot'] }, sort: 'TOP_RATED', first: 5 },
        },
        error: new Error('Nede'),
      },
    ]);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container).toBeEmptyDOMElement();
  });

  it('falls back to the wine type when the grape is unknown', async () => {
    renderSimilar(
      [
        {
          request: {
            query: SEARCH_WINES_QUERY,
            variables: { filter: { types: ['Red'] }, sort: 'TOP_RATED', first: 5 },
          },
          result: {
            data: {
              wines: {
                __typename: 'WineConnection',
                edges: [{ __typename: 'WineEdge', node: apiWine('1', 'Chianti') }],
              },
            },
          },
        },
      ],
      { ...WINE, grapes: [] },
    );

    expect(within(await list()).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Andre viner av samme type.')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderSimilar([similar([{ id: '1', name: 'Chianti' }])]);
    await list();
    expect(await axe(container)).toHaveNoViolations();
  });
});
