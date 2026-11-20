import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { meMock, TEST_USER } from '../../test/authMocks';
import { LocationProbe } from '../../test/LocationProbe';
import { AuthProvider } from '../auth/AuthProvider';
import { MY_REVIEWS_QUERY, REVIEWS_PAGE_SIZE, type ReviewOrder } from './api/myReviewsQuery';
import MyReviewsPage from './MyReviewsPage';

const review = (id: string) => ({
  __typename: 'Review',
  id: `r${id}`,
  rating: 4,
  comment: null,
  createdAt: '2026-11-18T12:00:00Z',
  updatedAt: '2026-11-18T12:00:00Z',
  wine: { __typename: 'Wine', id, name: `Vin ${id}`, type: 'Red' },
});

/** One page of reviews in one order, as the API sends it. */
function reviews(
  order: ReviewOrder,
  ids: string[],
  {
    totalCount = ids.length,
    after,
    next,
  }: { totalCount?: number; after?: string; next?: string } = {},
): MockLink.MockedResponse {
  return {
    request: {
      query: MY_REVIEWS_QUERY,
      variables: { first: REVIEWS_PAGE_SIZE, order, ...(after ? { after } : {}) },
    },
    result: {
      data: {
        me: {
          __typename: 'User',
          id: TEST_USER.id,
          reviews: {
            __typename: 'ReviewConnection',
            totalCount,
            edges: ids.map((id) => ({
              __typename: 'ReviewEdge',
              cursor: `c${id}`,
              node: review(id),
            })),
            pageInfo: {
              __typename: 'PageInfo',
              hasNextPage: Boolean(next),
              endCursor: next ?? null,
            },
          },
        },
      },
    },
  };
}

function renderPage(mocks: MockLink.MockedResponse[], path = '/mine/dommer') {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={[meMock(TEST_USER), ...mocks]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Routes>
            <Route path="mine/dommer" element={<MyReviewsPage />} />
          </Routes>
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const list = () => screen.findByRole('list', { name: 'Mine dommer' });
const wines = (element: HTMLElement) =>
  within(element)
    .getAllByRole('link')
    .map((link) => link.textContent);
const orderField = () => screen.getByRole('combobox', { name: 'Rekkefølge' });

describe('MyReviewsPage', () => {
  it('shows the newest first, and says what the order is by', async () => {
    renderPage([reviews('NEWEST', ['3', '2', '1'])]);

    expect(wines(await list())).toEqual(['Vin 3', 'Vin 2', 'Vin 1']);
    expect(screen.getByRole('heading', { level: 1, name: 'Mine dommer' })).toBeInTheDocument();
    expect(screen.getByText(/Sortert etter når du ga dommen/)).toBeInTheDocument();
    expect(orderField()).toHaveValue('NEWEST');
    expect(screen.getByRole('status')).toHaveTextContent('Viser 3 av 3 dommer, nyeste først');
    expect(document.title).toBe('Mine dommer – Kork & Krone');
  });

  it('shows the oldest first when chosen, and keeps the choice in the URL', async () => {
    const { user } = renderPage([
      reviews('NEWEST', ['3', '2', '1']),
      reviews('OLDEST', ['1', '2', '3']),
    ]);
    await list();

    await user.selectOptions(orderField(), 'Eldste først');

    await waitFor(() =>
      expect(wines(screen.getByRole('list'))).toEqual(['Vin 1', 'Vin 2', 'Vin 3']),
    );
    expect(screen.getByTestId('location')).toHaveTextContent('/mine/dommer?sortering=eldste');
    expect(orderField()).toHaveFocus();
  });

  it('opens with the oldest first from the URL, as after a reload', async () => {
    renderPage([reviews('OLDEST', ['1', '2'])], '/mine/dommer?sortering=eldste');
    expect(wines(await list())).toEqual(['Vin 1', 'Vin 2']);
    expect(orderField()).toHaveValue('OLDEST');
  });

  it('loads more in the same order, and moves focus to the first new review', async () => {
    const { user } = renderPage(
      [
        reviews('OLDEST', ['1'], { totalCount: 2, next: 'c1' }),
        reviews('OLDEST', ['2'], { totalCount: 2, after: 'c1' }),
      ],
      '/mine/dommer?sortering=eldste',
    );
    await list();

    await user.click(screen.getByRole('button', { name: 'Last inn flere' }));

    await waitFor(() => expect(screen.getByRole('link', { name: 'Vin 2' })).toHaveFocus());
    expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
  });

  it('explains an empty list, without a choice of order', async () => {
    renderPage([reviews('NEWEST', [])]);
    expect(await screen.findByText(/Du har ikke gitt noen dommer ennå/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderPage([reviews('NEWEST', ['2', '1'])]);
    await list();
    expect(await axe(container)).toHaveNoViolations();
  });
});
