import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { SEARCH_DEBOUNCE_MS } from '../../hooks/useDebouncedUrlText';
import { createApolloCache } from '../../lib/apollo';
import { meMock, TEST_USER } from '../../test/authMocks';
import { HELD_BACK } from '../../test/heldBack';
import { LocationProbe } from '../../test/LocationProbe';
import { AuthProvider } from '../auth/AuthProvider';
import { MY_REVIEWS_QUERY, REVIEWS_PAGE_SIZE, type ReviewOrder } from './api/myReviewsQuery';
import MyReviewsPage from './MyReviewsPage';

const review = (id: string) => ({
  __typename: 'Review',
  id: `r${id}`,
  rating: 4,
  comment: id === '2' ? 'Perfekt til lam' : null,
  createdAt: '2026-11-18T12:00:00Z',
  updatedAt: '2026-11-18T12:00:00Z',
  wine: { __typename: 'Wine', id, name: `Vin ${id}`, type: 'Red' },
});

/** One page of reviews in one order, and for one search, as the API sends it. */
function reviews(
  order: ReviewOrder,
  ids: string[],
  {
    totalCount = ids.length,
    search,
    after,
    next,
  }: { totalCount?: number; search?: string; after?: string; next?: string } = {},
): MockLink.MockedResponse {
  return {
    request: {
      query: MY_REVIEWS_QUERY,
      variables: {
        first: REVIEWS_PAGE_SIZE,
        order,
        ...(search ? { search } : {}),
        ...(after ? { after } : {}),
      },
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

function renderPage(
  mocks: MockLink.MockedResponse[],
  path = '/mine/dommer',
  userOptions: Parameters<typeof userEvent.setup>[0] = {},
) {
  const user = userEvent.setup(userOptions);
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
const searchField = () => screen.getByRole('searchbox', { name: 'Søk i dommene dine' });
const location = () => screen.getByTestId('location');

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
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderPage([reviews('NEWEST', ['2', '1'])]);
    await list();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('MyReviewsPage – searching', () => {
  it('opens with the search from the URL, as after a reload, and says how many it found', async () => {
    renderPage([reviews('NEWEST', ['2'], { search: 'lam' })], '/mine/dommer?q=lam');

    expect(wines(await list())).toEqual(['Vin 2']);
    expect(searchField()).toHaveValue('lam');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Viser 1 av 1 dom for «lam», nyeste først',
    );
  });

  it('says so when nothing matches, and keeps the search field and the order', async () => {
    renderPage([reviews('NEWEST', [], { search: 'ukjent' })], '/mine/dommer?q=ukjent');

    expect(await screen.findByText('Ingen dommer for «ukjent»')).toHaveAttribute('role', 'status');
    expect(searchField()).toHaveValue('ukjent');
    expect(orderField()).toBeInTheDocument();
    // Not the text for a user who has never given a review.
    expect(screen.queryByText(/Du har ikke gitt noen dommer ennå/)).not.toBeInTheDocument();
  });

  it('keeps the search when the order changes', async () => {
    const { user } = renderPage(
      [
        reviews('NEWEST', ['3', '2'], { search: 'vin' }),
        reviews('OLDEST', ['2', '3'], { search: 'vin' }),
      ],
      '/mine/dommer?q=vin',
    );
    await list();

    await user.selectOptions(orderField(), 'Eldste først');

    await waitFor(() => expect(wines(screen.getByRole('list'))).toEqual(['Vin 2', 'Vin 3']));
    expect(location()).toHaveTextContent('/mine/dommer?q=vin&sortering=eldste');
  });

  it('loads more within the search', async () => {
    const { user } = renderPage(
      [
        reviews('NEWEST', ['3'], { search: 'vin', totalCount: 2, next: 'c3' }),
        reviews('NEWEST', ['2'], { search: 'vin', totalCount: 2, after: 'c3' }),
      ],
      '/mine/dommer?q=vin',
    );
    await list();

    await user.click(screen.getByRole('button', { name: 'Last inn flere' }));

    await waitFor(() => expect(screen.getByRole('link', { name: 'Vin 2' })).toHaveFocus());
    expect(wines(screen.getByRole('list'))).toEqual(['Vin 3', 'Vin 2']);
  });

  it('has no axe violations with a search that finds nothing', async () => {
    const { container } = renderPage(
      [reviews('NEWEST', [], { search: 'ukjent' })],
      '/mine/dommer?q=ukjent',
    );
    await screen.findByText('Ingen dommer for «ukjent»');
    expect(await axe(container)).toHaveNoViolations();
  });

  describe('typing', () => {
    /*
     * The field waits SEARCH_DEBOUNCE_MS after the last key press, as on the search page, and
     * these tests use the same setup as SearchPage.test.tsx, so they never depend on how fast
     * the machine is: fake timers, so the pause only ends when the test moves the clock;
     * shouldAdvanceTime, so Testing Library and Apollo's mocks still get their time; and
     * delay: null, so user-event types a whole word without a pause the clock could use.
     * Each mock answers once, so a search for «l» or «la» on the way would fail the test.
     */
    beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
    afterEach(() => vi.useRealTimers());

    const renderTyping = (mocks: MockLink.MockedResponse[]) =>
      renderPage(mocks, '/mine/dommer', { delay: null });

    /** The user stops typing: the pause runs out and the URL is updated. */
    const pause = () => act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));

    it('searches once the user has finished typing, and keeps focus in the field', async () => {
      const { user } = renderTyping([
        reviews('NEWEST', ['3', '2', '1']),
        reviews('NEWEST', ['2'], { search: 'lam' }),
      ]);
      await list();

      await user.type(searchField(), 'lam');
      expect(location()).toHaveTextContent(/^\/mine\/dommer$/);
      await pause();

      expect(location()).toHaveTextContent('/mine/dommer?q=lam');
      await waitFor(() => expect(wines(screen.getByRole('list'))).toEqual(['Vin 2']));
      expect(screen.getByRole('status')).toHaveTextContent('Viser 1 av 1 dom for «lam»');
      expect(searchField()).toHaveFocus();
    });

    it('searches at once on Enter', async () => {
      const { user } = renderTyping([
        reviews('NEWEST', ['3', '2', '1']),
        reviews('NEWEST', ['2'], { search: 'lam' }),
      ]);
      await list();

      await user.type(searchField(), 'lam{Enter}');

      expect(location()).toHaveTextContent('/mine/dommer?q=lam');
      await waitFor(() => expect(wines(screen.getByRole('list'))).toEqual(['Vin 2']));
    });

    it('shows every review again when the field is emptied, from the cache', async () => {
      const { user } = renderTyping([
        reviews('NEWEST', ['3', '2', '1']),
        reviews('NEWEST', ['2'], { search: 'lam' }),
        // Held back: the reviews can only come from the cache.
        { ...reviews('NEWEST', ['3', '2', '1']), delay: HELD_BACK },
      ]);
      await list();
      await user.type(searchField(), 'lam{Enter}');
      await waitFor(() => expect(wines(screen.getByRole('list'))).toEqual(['Vin 2']));

      await user.clear(searchField());
      await pause();

      expect(location()).toHaveTextContent(/^\/mine\/dommer$/);
      await waitFor(() =>
        expect(wines(screen.getByRole('list'))).toEqual(['Vin 3', 'Vin 2', 'Vin 1']),
      );
    });
  });
});
