import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { meMock, TEST_USER } from '../../test/authMocks';
import { AuthReady } from '../../test/AuthReady';
import { HELD_BACK } from '../../test/heldBack';
import { LocationProbe } from '../../test/LocationProbe';
import { AuthProvider } from '../auth/AuthProvider';
import { SET_WINE_IN_LIST_MUTATION } from '../lists/api/listQueries';
import { LIST_PAGE_SIZE } from '../lists/api/useMyWineList';
import { MY_WINE_LIST_QUERY, type WineListSort } from '../lists/api/myWineListQuery';
import MyListPage from './MyListPage';

const apiWine = (id: string, name: string) => ({
  __typename: 'Wine',
  id,
  name,
  type: 'Red',
  grapes: ['Merlot'],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Produsent',
  communityRating: 4.2,
  communityRatingCount: 12,
  myLists: ['WANT_TO_TRY'],
});

type Saved = { id: string; name: string };

/**
 * One page of «Vil prøve» in one order, as the API sends it. The newest first is asked for
 * without a sort, so it shares the cache with «Min side».
 */
function page(
  saved: Saved[],
  {
    totalCount = saved.length,
    sort = 'NEWEST',
    after,
    next,
  }: { totalCount?: number; sort?: WineListSort; after?: string; next?: string } = {},
): MockLink.MockedResponse {
  return {
    request: {
      query: MY_WINE_LIST_QUERY,
      variables: {
        list: 'WANT_TO_TRY',
        ...(sort !== 'NEWEST' && { sort }),
        first: LIST_PAGE_SIZE,
        ...(after ? { after } : {}),
      },
    },
    result: {
      data: {
        me: {
          __typename: 'User',
          id: TEST_USER.id,
          wines: {
            __typename: 'WineConnection',
            totalCount,
            edges: saved.map((wine) => ({
              __typename: 'WineEdge',
              cursor: `c${wine.id}`,
              node: apiWine(wine.id, wine.name),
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

/** The browser's back button. */
function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(-1)}>
      Nettleserens tilbakeknapp
    </button>
  );
}

/** The list page, opened from «Min side», so there is a page to go back to. */
function renderPage(
  mocks: MockLink.MockedResponse[],
  path = '/mine/vil-prove',
  cache = createApolloCache(),
) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={[meMock(TEST_USER), ...mocks]} cache={cache}>
      <MemoryRouter initialEntries={['/mine', path]} initialIndex={1}>
        <AuthProvider>
          <Routes>
            <Route path="mine" element={<h1>Min side</h1>} />
            <Route path="mine/:list" element={<MyListPage />} />
          </Routes>
          <AuthReady />
          <BackButton />
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const list = () => screen.findByRole('list', { name: 'Viner du vil prøve' });
const sortField = () => screen.getByRole('combobox', { name: 'Sorter etter' });
const location = () => screen.getByTestId('location');
const two: Saved[] = [
  { id: '1', name: 'Amarone' },
  { id: '2', name: 'Barolo' },
];
const names = (element: HTMLElement) =>
  within(element)
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('MyListPage', () => {
  it('explains the empty list and links to the search', async () => {
    renderPage([page([])]);
    expect(await screen.findByText(/Du har ikke lagret noen viner ennå/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Utforsk viner' })).toHaveAttribute('href', '/sok');
    expect(document.title).toBe('Vil prøve – Kork & Krone');
    // Nothing to sort.
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('shows the whole list from the API, newest first, under a heading with its name', async () => {
    renderPage([
      page([
        { id: '111427', name: 'Chianti' },
        { id: '100062', name: 'Origem Merlot' },
      ]),
    ]);

    expect(names(await list())).toEqual(['Chianti', 'Origem Merlot']);
    expect(screen.getByRole('heading', { level: 1, name: 'Vil prøve' })).toBeInTheDocument();
    expect(screen.getByText('2 viner')).toBeInTheDocument();
    expect(sortField()).toHaveDisplayValue('Sist lagt til');
    // Nothing to say on the first load: the page itself shows the list.
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('link', { name: 'Tilbake til Min side' })).toHaveAttribute(
      'href',
      '/mine',
    );
  });

  describe('sorting', () => {
    it('offers the four orders, newest added first', async () => {
      renderPage([page(two)]);
      await list();

      expect(
        within(sortField())
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['Sist lagt til', 'Din dom', 'Best vurdert', 'Navn A–Å']);
      expect(location()).toHaveTextContent(/^\/mine\/vil-prove$/);
    });

    it('opens in the order from the URL, as after a reload', async () => {
      renderPage([page([...two].reverse(), { sort: 'NAME' })], '/mine/vil-prove?sortering=navn');

      expect(names(await list())).toEqual(['Barolo', 'Amarone']);
      expect(sortField()).toHaveDisplayValue('Navn A–Å');
    });

    it('shows the newest first for an order it does not know', async () => {
      renderPage([page(two)], '/mine/vil-prove?sortering=tull');

      expect(names(await list())).toEqual(['Amarone', 'Barolo']);
      expect(sortField()).toHaveDisplayValue('Sist lagt til');
    });

    it('fetches the list in the chosen order, keeps the order in the URL and focus on the select', async () => {
      const { user } = renderPage([
        page(two),
        page([...two].reverse(), { sort: 'COMMUNITY_RATING' }),
      ]);
      await list();

      await user.selectOptions(sortField(), 'Best vurdert');

      await waitFor(() => expect(names(screen.getByRole('list'))).toEqual(['Barolo', 'Amarone']));
      expect(location()).toHaveTextContent('/mine/vil-prove?sortering=best-vurdert');
      expect(sortField()).toHaveFocus();
      expect(screen.getByRole('status')).toHaveTextContent('2 viner, best vurdert først');
    });

    it('is reached with the Tab key, right after the back link', async () => {
      const { user } = renderPage([page(two)]);
      await list();

      await user.tab();
      expect(screen.getByRole('link', { name: 'Tilbake til Min side' })).toHaveFocus();
      await user.tab();
      expect(sortField()).toHaveFocus();
    });

    it('replaces the history entry, so the back button leaves the page after any number of changes', async () => {
      const { user } = renderPage([
        page(two),
        page(two, { sort: 'OWN_RATING' }),
        page([...two].reverse(), { sort: 'NAME' }),
      ]);
      await list();

      await user.selectOptions(sortField(), 'Din dom');
      await user.selectOptions(sortField(), 'Navn A–Å');
      await waitFor(() => expect(names(screen.getByRole('list'))).toEqual(['Barolo', 'Amarone']));

      await user.click(screen.getByRole('button', { name: 'Nettleserens tilbakeknapp' }));
      expect(location()).toHaveTextContent(/^\/mine$/);
    });

    it('goes back to the newest first, without a value in the URL, from the cache', async () => {
      // Only one answer for the newest first: the second time, the cached list is shown at once.
      const { user } = renderPage([
        page(two),
        page([...two].reverse(), { sort: 'NAME' }),
        { ...page(two), delay: HELD_BACK },
      ]);
      await list();
      await user.selectOptions(sortField(), 'Navn A–Å');
      await waitFor(() => expect(names(screen.getByRole('list'))).toEqual(['Barolo', 'Amarone']));

      await user.selectOptions(sortField(), 'Sist lagt til');

      // The network answer is held back, so the list can only come from the cache.
      await waitFor(() => expect(names(screen.getByRole('list'))).toEqual(['Amarone', 'Barolo']));
      expect(location()).toHaveTextContent(/^\/mine\/vil-prove$/);
    });

    it('loads more in the chosen order, and only speaks after the change of order', async () => {
      const { user } = renderPage([
        page(two),
        page([two[1]], { sort: 'NAME', totalCount: 2, next: 'n1' }),
        page([two[0]], { sort: 'NAME', totalCount: 2, after: 'n1' }),
      ]);
      await list();

      await user.selectOptions(sortField(), 'Navn A–Å');
      await waitFor(() =>
        expect(screen.getByRole('status')).toHaveTextContent(
          'Viser 1 av 2 viner, sortert etter navn',
        ),
      );
      await user.click(screen.getByRole('button', { name: 'Last inn flere' }));

      await waitFor(() => expect(screen.getByRole('link', { name: 'Amarone' })).toHaveFocus());
      expect(names(screen.getByRole('list'))).toEqual(['Barolo', 'Amarone']);
      // Focus on the first new wine says enough: the live region is quiet.
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('has no axe violations with an order chosen', async () => {
      const { container } = renderPage(
        [page(two, { sort: 'OWN_RATING' })],
        '/mine/vil-prove?sortering=din-dom',
      );
      await list();
      expect(await axe(container)).toHaveNoViolations();
    });
  });

  it('takes a wine off the list at once when its bookmark is clicked', async () => {
    const { user } = renderPage([
      page([{ id: '100062', name: 'Origem Merlot' }]),
      {
        request: {
          query: SET_WINE_IN_LIST_MUTATION,
          variables: { wineId: '100062', list: 'WANT_TO_TRY', inList: false },
        },
        result: { data: { setWineInList: { __typename: 'Wine', id: '100062', myLists: [] } } },
      },
    ]);
    await list();
    await screen.findByTestId('auth-ready');

    await user.click(screen.getByRole('button', { name: 'Vil prøve Origem Merlot' }));

    expect(screen.getByText(/Du har ikke lagret noen viner ennå/)).toBeInTheDocument();
    // The button the user clicked is gone. The live region says what happened,
    // and focus moves to the heading of the list instead of the top of the page.
    expect(screen.getByRole('status')).toHaveTextContent('Fjernet fra listen. Listen er tom.');
    expect(screen.getByRole('heading', { level: 1, name: 'Vil prøve' })).toHaveFocus();
  });

  describe('when «Min side» has already fetched the first four', () => {
    const six = ['1', '2', '3', '4', '5', '6'].map((id) => ({ id, name: `Vin ${id}` }));

    /** A cache with the four wines «Min side» fetched, in the same place as the list page's. */
    function cacheFromMyPage() {
      const cache = createApolloCache();
      const firstFour = page(six.slice(0, 4), { totalCount: 6, next: 'c4' });
      cache.writeQuery({
        query: MY_WINE_LIST_QUERY,
        variables: { list: 'WANT_TO_TRY', first: 4 },
        data: (firstFour.result as { data: Record<string, unknown> }).data,
      });
      return cache;
    }

    it('shows those wines at once, while the whole first page is fetched', async () => {
      // The answer is held back, so the page is seen before it arrives.
      renderPage([{ ...page(six), delay: HELD_BACK }], '/mine/vil-prove', cacheFromMyPage());

      expect(names(await list())).toEqual(['Vin 1', 'Vin 2', 'Vin 3', 'Vin 4']);
    });

    it('then shows the whole first page', async () => {
      renderPage([page(six)], '/mine/vil-prove', cacheFromMyPage());

      await waitFor(() => expect(names(screen.getByRole('list'))).toHaveLength(6));
      expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
    });
  });

  it('loads more wines, and moves focus to the first new one', async () => {
    const { user } = renderPage([
      page([{ id: '1', name: 'Første' }], { totalCount: 2, next: 'c1' }),
      page([{ id: '2', name: 'Andre' }], { totalCount: 2, after: 'c1' }),
    ]);
    expect(names(await list())).toEqual(['Første']);
    expect(screen.getByText('Viser 1 av 2 viner')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Last inn flere' }));

    await waitFor(() => expect(screen.getByRole('link', { name: 'Andre' })).toHaveFocus());
    expect(names(screen.getByRole('list', { name: 'Viner du vil prøve' }))).toEqual([
      'Første',
      'Andre',
    ]);
    expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
  });

  it('offers a new attempt when the wines cannot be fetched', async () => {
    renderPage([
      {
        request: {
          query: MY_WINE_LIST_QUERY,
          variables: { list: 'WANT_TO_TRY', first: LIST_PAGE_SIZE },
        },
        error: new Error('Nede'),
      },
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke hentet vinene');
    expect(screen.getByRole('button', { name: 'Prøv igjen' })).toBeInTheDocument();
  });

  it('says so when the address is not one of the lists', async () => {
    renderPage([], '/mine/finnes-ikke');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fant ikke listen' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Til Min side' })).toHaveAttribute('href', '/mine');
  });

  it('has no axe violations', async () => {
    const { container } = renderPage([page([{ id: '100062', name: 'Origem Merlot' }])]);
    await list();
    expect(await axe(container)).toHaveNoViolations();
  });
});
