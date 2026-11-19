import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { meMock, TEST_USER } from '../../test/authMocks';
import { AuthReady } from '../../test/AuthReady';
import { AuthProvider } from '../auth/AuthProvider';
import { SET_WINE_IN_LIST_MUTATION } from '../lists/api/listQueries';
import { LIST_PAGE_SIZE } from '../lists/api/useMyWineList';
import { MY_WINE_LIST_QUERY } from '../lists/api/myWineListQuery';
import MyPage from './MyPage';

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

/** One page of «Vil prøve», newest first, as the API sends it. */
function page(
  saved: Saved[],
  {
    totalCount = saved.length,
    after,
    next,
  }: { totalCount?: number; after?: string; next?: string } = {},
): MockLink.MockedResponse {
  return {
    request: {
      query: MY_WINE_LIST_QUERY,
      variables: { list: 'WANT_TO_TRY', first: LIST_PAGE_SIZE, ...(after ? { after } : {}) },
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

const list = () => screen.findByRole('list', { name: 'Viner du vil prøve' });
const names = (element: HTMLElement) =>
  within(element)
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('MyPage', () => {
  it('explains the empty list and links to the search', async () => {
    renderPage([page([])]);
    expect(await screen.findByText(/Du har ikke lagret noen viner ennå/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Utforsk viner' })).toHaveAttribute('href', '/sok');
    expect(document.title).toBe('Mine anmeldelser – Kork & Krone');
  });

  it('shows the wines on «Vil prøve» from the API, newest first', async () => {
    renderPage([
      page([
        { id: '111427', name: 'Chianti' },
        { id: '100062', name: 'Origem Merlot' },
      ]),
    ]);

    expect(names(await list())).toEqual(['Chianti', 'Origem Merlot']);
    expect(screen.getByText('2 viner')).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { level: 2, name: 'Vil prøve' })).toHaveFocus();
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

  it('has no axe violations', async () => {
    const { container } = renderPage([page([{ id: '100062', name: 'Origem Merlot' }])]);
    await list();
    expect(await axe(container)).toHaveNoViolations();
  });
});
