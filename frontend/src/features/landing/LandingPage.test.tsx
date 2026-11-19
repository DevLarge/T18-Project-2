import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { createApolloCache } from '../../lib/apollo';
import { AuthProvider } from '../auth/AuthProvider';
import { meMock } from '../../test/authMocks';
import { LANDING_QUERY } from './api/landingQuery';
import LandingPage from './LandingPage';

const mock = {
  request: { query: LANDING_QUERY },
  result: {
    data: {
      topRated: {
        __typename: 'WineConnection',
        totalCount: 100,
        edges: [
          {
            __typename: 'WineEdge',
            node: {
              __typename: 'Wine',
              id: '1',
              name: 'Testvin',
              type: 'Red',
              grapes: [],
              country: 'France',
              countryCode: 'FR',
              wineryName: 'Produsent',
              communityRating: 4.5,
              communityRatingCount: 10,
              myLists: [],
            },
          },
        ],
      },
      filterOptions: {
        __typename: 'FilterOptions',
        types: [{ __typename: 'FilterOption', value: 'Red', count: 100 }],
        countries: [{ __typename: 'FilterOption', value: 'FR' }],
      },
      recentReviews: [],
    },
  },
};

describe('LandingPage', () => {
  it('shows data from the API and sets the page title', async () => {
    render(
      <MockedProvider mocks={[mock, meMock()]} cache={createApolloCache()}>
        <MemoryRouter>
          {/* The wine cards have list buttons, which need to know who is logged in. */}
          <AuthProvider>
            <LandingPage />
          </AuthProvider>
        </MemoryRouter>
      </MockedProvider>,
    );

    const region = await screen.findByRole('region', { name: 'Best vurdert' });
    expect(await within(region).findByRole('link', { name: 'Testvin' })).toBeInTheDocument();
    expect(document.title).toBe('Kork & Krone – vin anmeldt av studenter');
  });
});
