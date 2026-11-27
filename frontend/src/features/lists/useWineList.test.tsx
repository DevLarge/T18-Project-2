import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApolloClient, ApolloLink, gql } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { MockLink } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { createApolloCache } from '../../lib/apollo';
import type { WineListName } from '../../lib/wineLists';
import { HELD_BACK } from '../../test/heldBack';
import { ME_QUERY } from '../auth/api/authQueries';
import { AuthProvider } from '../auth/AuthProvider';
import { useAuth } from '../auth/useAuth';
import { SET_WINE_IN_LIST_MUTATION, WINE_LISTS_FRAGMENT } from './api/listQueries';
import { useWineList } from './useWineList';

const WINE_ID = '7';
const USER = { __typename: 'User', id: '1', username: 'kari', createdAt: '2026-11-19T12:00:00Z' };

/** A plain button for one list, as the real buttons use the hook. */
function ListButton({ list }: { list: WineListName }) {
  const { isSaved, toggle, error } = useWineList(WINE_ID, list);
  return (
    <>
      <button type="button" aria-pressed={isSaved} onClick={toggle}>
        {list}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

/** Shown once AuthProvider knows who is logged in. Before that, a click is ignored on purpose. */
function Ready() {
  const { loading } = useAuth();
  return loading ? null : <p>Klar</p>;
}

/** Shows where a visitor was sent, and the page they will come back to. */
function LoginPage() {
  const state = useLocation().state as { from?: string } | null;
  return <p>Logg inn, så tilbake til {state?.from}</p>;
}

const me = (user: typeof USER | null): MockLink.MockedResponse => ({
  request: { query: ME_QUERY },
  result: { data: { me: user } },
});

function setWineInList(
  list: WineListName,
  inList: boolean,
  answer: MockLink.MockedResponse['result'] | Error,
  delay?: number,
): MockLink.MockedResponse {
  const request = {
    query: SET_WINE_IN_LIST_MUTATION,
    variables: { wineId: WINE_ID, list, inList },
  };
  return answer instanceof Error
    ? { request, error: answer, delay }
    : { request, result: answer, delay };
}

const wineWith = (myLists: WineListName[]) => ({
  data: { setWineInList: { __typename: 'Wine', id: WINE_ID, myLists } },
});

/** The wine is in the cache with `myLists`, as after a search or the wine page. */
function renderButtons(
  mocks: MockLink.MockedResponse[],
  { loggedIn = true, lists = [] as WineListName[], extraTried = false } = {},
) {
  const cache = createApolloCache();
  cache.writeFragment({
    fragment: WINE_LISTS_FRAGMENT,
    data: { __typename: 'Wine', id: WINE_ID, myLists: lists },
  });
  // Records each request when it is sent, not when the fake API answers.
  const sent: { operationName: string; variables: Record<string, unknown> }[] = [];
  const recorder = new ApolloLink((operation, forward) => {
    sent.push({ operationName: operation.operationName ?? '', variables: operation.variables });
    return forward(operation);
  });
  const client = new ApolloClient({
    link: ApolloLink.from([recorder, new MockLink([me(loggedIn ? USER : null), ...mocks])]),
    cache,
  });
  const user = userEvent.setup();
  render(
    <ApolloProvider client={client}>
      <MemoryRouter initialEntries={[`/vin/${WINE_ID}?fra=sok`]}>
        <AuthProvider>
          <Routes>
            <Route
              path="vin/:id"
              element={
                <>
                  <ListButton list="FAVOURITE" />
                  <ListButton list="WANT_TO_TRY" />
                  <ListButton list="TRIED" />
                  {/* A second button for the same list, like a card and the wine page. */}
                  {extraTried && <ListButton list="TRIED" />}
                  <Ready />
                </>
              }
            />
            <Route path="konto" element={<LoginPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </ApolloProvider>,
  );
  /** The variables of each request with this name, in the order they were sent. */
  const sentAs = (operationName: string) =>
    sent.filter((request) => request.operationName === operationName).map((r) => r.variables);
  return { user, cache, sentAs };
}

const button = (list: WineListName) => screen.getByRole('button', { name: list });

const ready = () => screen.findByText('Klar');

describe('useWineList', () => {
  it('shows the lists the wine is on, from the cache', async () => {
    renderButtons([], { lists: ['FAVOURITE'] });
    await ready();
    expect(button('FAVOURITE')).toHaveAttribute('aria-pressed', 'true');
    expect(button('WANT_TO_TRY')).toHaveAttribute('aria-pressed', 'false');
    expect(button('TRIED')).toHaveAttribute('aria-pressed', 'false');
  });

  it('changes at once, before the API has answered', async () => {
    const { user } = renderButtons(
      [setWineInList('WANT_TO_TRY', true, wineWith(['FAVOURITE', 'WANT_TO_TRY']), HELD_BACK)],
      { lists: ['FAVOURITE'] },
    );
    await ready();

    await user.click(button('WANT_TO_TRY'));

    expect(button('WANT_TO_TRY')).toHaveAttribute('aria-pressed', 'true');
  });

  it('sends one change at a time, also from two buttons for the same wine and list', async () => {
    const { user, sentAs } = renderButtons(
      // The answer is held back, so the first change is still on its way at the second click.
      [setWineInList('TRIED', true, wineWith(['TRIED']), HELD_BACK)],
      { extraTried: true },
    );
    await ready();

    const [first, second] = screen.getAllByRole('button', { name: 'TRIED' });
    await user.click(first);
    await user.click(second);

    // The second click would have taken the wine off again. It was ignored, not sent.
    await waitFor(() =>
      expect(sentAs('SetWineInList')).toEqual([{ wineId: WINE_ID, list: 'TRIED', inList: true }]),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(second).toHaveAttribute('aria-pressed', 'true');
  });

  it('takes the wine off «Vil prøve» at once when it is marked as tried', async () => {
    const { user } = renderButtons(
      [setWineInList('TRIED', true, wineWith(['FAVOURITE', 'TRIED']))],
      { lists: ['FAVOURITE', 'WANT_TO_TRY'] },
    );
    await ready();

    await user.click(button('TRIED'));

    expect(button('TRIED')).toHaveAttribute('aria-pressed', 'true');
    expect(button('WANT_TO_TRY')).toHaveAttribute('aria-pressed', 'false');
  });

  it('takes the wine off the list, and keeps the answer from the API', async () => {
    const { user } = renderButtons([setWineInList('FAVOURITE', false, wineWith([]))], {
      lists: ['FAVOURITE'],
    });
    await ready();

    await user.click(button('FAVOURITE'));

    await waitFor(() => expect(button('FAVOURITE')).toHaveAttribute('aria-pressed', 'false'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('goes back and says why when the change fails', async () => {
    const { user } = renderButtons(
      [setWineInList('TRIED', true, new TypeError('Failed to fetch'))],
      { lists: ['FAVOURITE', 'WANT_TO_TRY'] },
    );
    await ready();

    await user.click(button('TRIED'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vi fikk ikke lagret endringen. Vi fikk ikke kontakt med serveren.',
    );
    expect(button('TRIED')).toHaveAttribute('aria-pressed', 'false');
    expect(button('WANT_TO_TRY')).toHaveAttribute('aria-pressed', 'true');
  });

  it('takes the wine off the user’s list pages in the cache at once', async () => {
    const { user, cache } = renderButtons([setWineInList('FAVOURITE', false, wineWith([]))], {
      lists: ['FAVOURITE'],
    });
    const LIST = gql`
      query MyList {
        me {
          id
          wines(list: FAVOURITE) {
            totalCount
            edges {
              cursor
              node {
                id
              }
            }
          }
        }
      }
    `;
    cache.writeQuery({
      query: LIST,
      data: {
        me: {
          __typename: 'User',
          id: USER.id,
          wines: {
            __typename: 'WineConnection',
            totalCount: 1,
            edges: [
              { __typename: 'WineEdge', cursor: 'c', node: { __typename: 'Wine', id: WINE_ID } },
            ],
          },
        },
      },
    });
    await ready();

    await user.click(button('FAVOURITE'));

    // At once in the optimistic layer, which the page reads ...
    expect(cache.readQuery({ query: LIST, optimistic: true })).toMatchObject({
      me: { wines: { totalCount: 0, edges: [] } },
    });
    // ... and for good when the API has answered.
    await waitFor(() =>
      expect(cache.readQuery({ query: LIST })).toMatchObject({
        me: { wines: { totalCount: 0, edges: [] } },
      }),
    );
  });

  it('sends a visitor to log in, and back to the same page afterwards', async () => {
    const { user } = renderButtons([], { loggedIn: false, lists: ['FAVOURITE'] });
    await ready();
    // A visitor has no lists, even if the cache still has some from before.
    expect(button('FAVOURITE')).toHaveAttribute('aria-pressed', 'false');

    await user.click(button('WANT_TO_TRY'));

    expect(
      await screen.findByText(`Logg inn, så tilbake til /vin/${WINE_ID}?fra=sok`),
    ).toBeInTheDocument();
  });

  it('ignores a click made before it knows who is logged in', async () => {
    const { user, sentAs } = renderButtons([]);

    // No `ready()`: `me` has not been answered yet.
    await user.click(button('TRIED'));
    await ready();

    expect(button('TRIED')).toHaveAttribute('aria-pressed', 'false');
    expect(sentAs('SetWineInList')).toEqual([]);
    expect(screen.queryByText(/Logg inn, så tilbake/)).not.toBeInTheDocument();
  });
});
