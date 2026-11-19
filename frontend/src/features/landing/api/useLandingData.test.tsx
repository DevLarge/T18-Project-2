import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { LANDING_QUERY } from './landingQuery';
import { useLandingData } from './useLandingData';

const result = {
  data: {
    topRated: {
      __typename: 'WineConnection',
      totalCount: 1,
      edges: [
        {
          __typename: 'WineEdge',
          node: {
            __typename: 'Wine',
            id: '1',
            name: 'Test Wine',
            type: 'White',
            grapes: ['Riesling'],
            country: 'Germany',
            countryCode: 'DE',
            wineryName: 'Winery',
            communityRating: 4.2,
            communityRatingCount: 12,
            myLists: [],
          },
        },
      ],
    },
    filterOptions: {
      __typename: 'FilterOptions',
      types: [{ __typename: 'FilterOption', value: 'White', count: 1 }],
      countries: [{ __typename: 'FilterOption', value: 'DE' }],
    },
    recentReviews: [],
  },
};

const success: MockLink.MockedResponse = { request: { query: LANDING_QUERY }, result };
const failure: MockLink.MockedResponse = {
  request: { query: LANDING_QUERY },
  error: new Error('Network error'),
};

function renderLanding(mocks: MockLink.MockedResponse[]) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MockedProvider mocks={mocks}>{children}</MockedProvider>
  );
  return renderHook(() => useLandingData(), { wrapper });
}

describe('useLandingData', () => {
  it('starts loading and then gives mapped data from the API', async () => {
    const { result: hook } = renderLanding([success]);

    expect(hook.current.loading).toBe(true);
    await waitFor(() => expect(hook.current.loading).toBe(false));

    expect(hook.current.data?.stats).toEqual({ wineCount: 1, countryCount: 1 });
    expect(hook.current.data?.topRated[0].winery).toBe('Winery');
    expect(hook.current.error).toBeUndefined();
  });

  it('gives an error when the request fails, and refetch tries again', async () => {
    const { result: hook } = renderLanding([failure, success]);

    await waitFor(() => expect(hook.current.error?.message).toBe('Network error'));
    expect(hook.current.data).toBeUndefined();

    act(() => hook.current.refetch());
    await waitFor(() => expect(hook.current.data?.topRated).toHaveLength(1));
    expect(hook.current.error).toBeUndefined();
  });

  it('keeps showing the error when a new attempt also fails', async () => {
    const secondFailure = { ...failure, error: new Error('Second network error') };
    const { result: hook } = renderLanding([failure, secondFailure]);

    await waitFor(() => expect(hook.current.error).toBeDefined());
    act(() => hook.current.refetch());
    await waitFor(() => expect(hook.current.error?.message).toBe('Second network error'));
    expect(hook.current.loading).toBe(false);
  });
});
