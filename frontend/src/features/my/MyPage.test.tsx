import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import type { WineListName } from '../../lib/wineLists';
import { meMock, TEST_USER } from '../../test/authMocks';
import { AuthReady } from '../../test/AuthReady';
import { AuthProvider } from '../auth/AuthProvider';
import { SET_WINE_IN_LIST_MUTATION } from '../lists/api/listQueries';
import { MY_WINE_LIST_QUERY } from '../lists/api/myWineListQuery';
import { LIST_PAGE_SIZE } from '../lists/api/useMyWineList';
import { SET_TOP_FAVOURITES_MUTATION } from './api/topFavouritesMutation';
import { MY_PROFILE_QUERY, PREVIEW_SIZE } from './api/myProfileQuery';
import MyPage from './MyPage';

const apiWine = (id: string, myLists: WineListName[]) => ({
  __typename: 'Wine',
  id,
  name: `Vin ${id}`,
  type: 'Red',
  grapes: ['Merlot'],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Produsent',
  communityRating: 4.2,
  communityRatingCount: 12,
  myLists,
});

/** The newest wines on a list, and how many it has in all. */
function preview(list: WineListName, ids: string[], totalCount = ids.length) {
  return {
    __typename: 'WineConnection',
    totalCount,
    edges: ids.map((id) => ({
      __typename: 'WineEdge',
      cursor: `c${id}`,
      node: apiWine(id, [list]),
    })),
    pageInfo: { __typename: 'PageInfo', hasNextPage: totalCount > ids.length, endCursor: null },
  };
}

/** One of the user's reviews. `updatedAt` later than `createdAt` means it was changed. */
const review = (
  id: string,
  rating: number,
  comment: string | null,
  createdAt = '2026-11-18T12:00:00Z',
  updatedAt = createdAt,
) => ({
  __typename: 'Review',
  id: `r${id}`,
  rating,
  comment,
  createdAt,
  updatedAt,
  wine: { __typename: 'Wine', id, name: `Vin ${id}`, type: 'Red' },
});

interface Profile {
  username?: string;
  reviews?: ReturnType<typeof review>[];
  reviewCount?: number;
  top?: string[];
  favourites?: string[];
  favouriteCount?: number;
  wantToTry?: string[];
  tried?: string[];
}

function profile({
  username = TEST_USER.username,
  reviews = [],
  reviewCount = reviews.length,
  top = [],
  favourites = [],
  favouriteCount,
  wantToTry = [],
  tried = [],
}: Profile = {}): MockLink.MockedResponse {
  return {
    request: { query: MY_PROFILE_QUERY, variables: { preview: PREVIEW_SIZE } },
    result: {
      data: {
        me: {
          ...TEST_USER,
          username,
          topFavourites: top.map((id) => apiWine(id, ['FAVOURITE'])),
          favourites: preview('FAVOURITE', favourites, favouriteCount),
          wantToTry: preview('WANT_TO_TRY', wantToTry),
          tried: preview('TRIED', tried),
          reviews: {
            __typename: 'ReviewConnection',
            totalCount: reviewCount,
            edges: reviews.map((node) => ({ __typename: 'ReviewEdge', cursor: node.id, node })),
            pageInfo: {
              __typename: 'PageInfo',
              hasNextPage: reviewCount > reviews.length,
              endCursor: null,
            },
          },
        },
      },
    },
  };
}

function renderPage(mocks: MockLink.MockedResponse[]) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={[meMock(TEST_USER), ...mocks]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/mine']}>
        <AuthProvider>
          <MyPage />
          <AuthReady />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const section = (name: string) => screen.getByRole('region', { name });
const loaded = () => screen.findByText('kari');
const wineNames = (list: HTMLElement) =>
  within(list)
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('MyPage («Min side»)', () => {
  it('says who the user is and since when', async () => {
    renderPage([profile()]);
    await loaded();
    expect(screen.getByRole('heading', { level: 1, name: 'Min side' })).toBeInTheDocument();
    expect(screen.getByText(/Medlem siden november 2026/)).toBeInTheDocument();
    expect(document.title).toBe('Min side – Kork & Krone');
  });

  it('tells the demo user that the account is shared', async () => {
    renderPage([profile({ username: 'demo' })]);
    expect(await screen.findByText('Du er logget inn som demobruker.')).toBeInTheDocument();
  });

  it('shows no demo notice for other users', async () => {
    renderPage([profile()]);
    await loaded();
    expect(screen.queryByText(/demobruker/)).not.toBeInTheDocument();
  });

  it('shows the top 4 in order, as an ordered list', async () => {
    renderPage([profile({ top: ['3', '1', '2'], favourites: ['1', '2', '3'] })]);
    await loaded();
    const top = within(section('Topp 4')).getByRole('list', { name: 'Topp 4 favoritter' });
    expect(top.tagName).toBe('OL');
    expect(wineNames(top)).toEqual(['Vin 3', 'Vin 1', 'Vin 2']);
    // Always four numbered places. A free place says so.
    const places = within(top).getAllByRole('listitem');
    expect(places.map((place) => place.textContent?.slice(0, 2))).toEqual(['1.', '2.', '3.', '4.']);
    expect(places[3]).toHaveTextContent('Ledig plass');
  });

  it('shows the newest wines on each list, with a link to the whole list', async () => {
    renderPage([
      profile({ favourites: ['1', '2', '3', '4'], favouriteCount: 9, wantToTry: ['5'] }),
    ]);
    await loaded();

    const favourites = section('Favoritter');
    expect(within(favourites).getByText('9 viner')).toBeInTheDocument();
    expect(wineNames(within(favourites).getByRole('list'))).toEqual([
      'Vin 1',
      'Vin 2',
      'Vin 3',
      'Vin 4',
    ]);
    expect(within(favourites).getByRole('link', { name: 'Se alle 9 favoritter' })).toHaveAttribute(
      'href',
      '/mine/favoritter',
    );
    expect(
      within(section('Vil prøve')).getByRole('link', { name: 'Se vinen du vil prøve' }),
    ).toHaveAttribute('href', '/mine/vil-prove');
  });

  it('explains each empty list and links to the search', async () => {
    renderPage([profile()]);
    await loaded();

    expect(within(section('Topp 4')).getByText(/du har ingen ennå/)).toBeInTheDocument();
    for (const [name, text] of [
      ['Favoritter', /Du har ingen favoritter ennå/],
      ['Vil prøve', /Du har ikke lagret noen viner ennå/],
      ['Har prøvd', /Du har ikke merket noen viner som prøvd ennå/],
    ] as const) {
      const part = section(name);
      expect(within(part).getByText(text)).toBeInTheDocument();
      expect(within(part).getByRole('link', { name: 'Utforsk viner' })).toHaveAttribute(
        'href',
        '/sok',
      );
    }
  });

  it('says the top 4 is not chosen yet when the user has favourites', async () => {
    renderPage([profile({ favourites: ['1'] })]);
    await loaded();
    expect(
      within(section('Topp 4')).getByText(/Du har ikke valgt topp 4 ennå/),
    ).toBeInTheDocument();
  });

  it('shows the new top 4 at once after «Endre topp 4» is saved', async () => {
    const { user } = renderPage([
      profile({ favourites: ['1', '2'] }),
      {
        request: {
          query: MY_WINE_LIST_QUERY,
          variables: { list: 'FAVOURITE', first: LIST_PAGE_SIZE },
        },
        result: {
          data: {
            me: { ...TEST_USER, wines: preview('FAVOURITE', ['1', '2']) },
          },
        },
      },
      {
        request: { query: SET_TOP_FAVOURITES_MUTATION, variables: { wineIds: ['2'] } },
        result: {
          data: {
            setTopFavourites: {
              __typename: 'User',
              id: TEST_USER.id,
              topFavourites: [apiWine('2', ['FAVOURITE'])],
            },
          },
        },
      },
    ]);
    await loaded();

    await user.click(screen.getByRole('button', { name: 'Endre topp 4' }));
    await user.click(await screen.findByRole('button', { name: 'Legg til Vin 2' }));
    await user.click(screen.getByRole('button', { name: 'Lagre topp 4' }));

    // The answer updates the user in the cache, and «Min side» reads the top 4 from there.
    const top = await within(section('Topp 4')).findByRole('list', { name: 'Topp 4 favoritter' });
    expect(wineNames(top)).toEqual(['Vin 2']);
  });

  it('takes a wine off a list at once, says so, and moves focus to the list heading', async () => {
    const { user } = renderPage([
      profile({ wantToTry: ['5', '6'] }),
      {
        request: {
          query: SET_WINE_IN_LIST_MUTATION,
          variables: { wineId: '5', list: 'WANT_TO_TRY', inList: false },
        },
        result: { data: { setWineInList: { __typename: 'Wine', id: '5', myLists: [] } } },
      },
    ]);
    await loaded();
    await screen.findByTestId('auth-ready');

    await user.click(screen.getByRole('button', { name: 'Vil prøve Vin 5' }));

    const wantToTry = section('Vil prøve');
    expect(wineNames(within(wantToTry).getByRole('list'))).toEqual(['Vin 6']);
    expect(within(wantToTry).getByText('1 vin')).toBeInTheDocument();
    expect(within(wantToTry).getByRole('status')).toHaveTextContent(
      'Fjernet fra listen. 1 vin igjen.',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Vil prøve' })).toHaveFocus();
  });

  it('shows the newest reviews, when each was given and changed, and a link to all', async () => {
    renderPage([
      profile({
        reviews: [
          review('1', 4.5, 'Fyldig og god', '2026-11-10T12:00:00Z', '2026-11-18T12:00:00Z'),
          review('2', 2, null),
        ],
        reviewCount: 7,
      }),
    ]);
    await loaded();

    const part = section('Mine dommer');
    const items = within(within(part).getByRole('list', { name: 'Mine dommer' })).getAllByRole(
      'article',
    );
    expect(within(items[0]).getByRole('link', { name: 'Vin 1' })).toHaveAttribute('href', '/vin/1');
    expect(items[0]).toHaveTextContent('4,5 av 5 stjerner');
    expect(items[0]).toHaveTextContent(/Gitt .+ · endret /);
    expect(items[0]).toHaveTextContent('Fyldig og god');
    // Never changed: only when it was given.
    expect(items[1]).toHaveTextContent(/Gitt /);
    expect(items[1]).not.toHaveTextContent('endret');
    expect(within(part).getByRole('link', { name: 'Se alle 7 dommer' })).toHaveAttribute(
      'href',
      '/mine/dommer',
    );
  });

  it('explains when the user has no reviews', async () => {
    renderPage([profile()]);
    await loaded();
    expect(
      within(section('Mine dommer')).getByText(/Du har ikke gitt noen dommer ennå/),
    ).toBeInTheDocument();
  });

  it('offers a new attempt when the page cannot be fetched', async () => {
    renderPage([
      {
        request: { query: MY_PROFILE_QUERY, variables: { preview: PREVIEW_SIZE } },
        error: new Error('Nede'),
      },
    ]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke hentet siden din');
    expect(screen.getByRole('button', { name: 'Prøv igjen' })).toBeInTheDocument();
  });

  it('has no axe violations, with and without wines', async () => {
    const full = renderPage([
      profile({
        top: ['1'],
        favourites: ['1', '2'],
        wantToTry: ['3'],
        tried: ['4'],
        reviews: [review('4', 4, 'God')],
      }),
    ]);
    await loaded();
    expect(await axe(full.container)).toHaveNoViolations();
    full.unmount();

    const empty = renderPage([profile()]);
    await loaded();
    expect(await axe(empty.container)).toHaveNoViolations();
  });
});
