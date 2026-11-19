import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../../lib/apollo';
import type { WineSummary } from '../../../lib/types';
import { TEST_USER } from '../../../test/authMocks';
import { MY_WINE_LIST_QUERY } from '../../lists/api/myWineListQuery';
import { LIST_PAGE_SIZE } from '../../lists/api/useMyWineList';
import { SET_TOP_FAVOURITES_MUTATION } from '../api/topFavouritesMutation';
import { TopFavourites } from './TopFavourites';

const summary = (id: string): WineSummary => ({
  id,
  name: `Vin ${id}`,
  winery: 'Produsent',
  country: 'Italia',
  type: 'RED',
  grapes: [],
  community: { average: 4, count: 10 },
  students: null,
});

const apiWine = (id: string) => ({
  __typename: 'Wine',
  id,
  name: `Vin ${id}`,
  type: 'Red',
  grapes: [],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Produsent',
  communityRating: 4,
  communityRatingCount: 10,
  myLists: ['FAVOURITE'],
});

/** The user's favourites, newest first, as the editor fetches them. */
function favourites(ids: string[]): MockLink.MockedResponse {
  return {
    request: { query: MY_WINE_LIST_QUERY, variables: { list: 'FAVOURITE', first: LIST_PAGE_SIZE } },
    result: {
      data: {
        me: {
          __typename: 'User',
          id: TEST_USER.id,
          wines: {
            __typename: 'WineConnection',
            totalCount: ids.length,
            edges: ids.map((id) => ({ __typename: 'WineEdge', cursor: id, node: apiWine(id) })),
            pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
          },
        },
      },
    },
  };
}

function setTop(ids: string[], answer: 'ok' | Error = 'ok') {
  const sent = vi.fn();
  const request = { query: SET_TOP_FAVOURITES_MUTATION, variables: { wineIds: ids } };
  const mock: MockLink.MockedResponse =
    answer instanceof Error
      ? { request, error: answer }
      : {
          request,
          result: () => {
            sent();
            return {
              data: {
                setTopFavourites: {
                  __typename: 'User',
                  id: TEST_USER.id,
                  topFavourites: ids.map(apiWine),
                },
              },
            };
          },
        };
  return { mock, sent };
}

/** The top 4 as saved: `top`, chosen among `favs`. */
function renderTop(top: string[], favs: string[], mocks: MockLink.MockedResponse[] = []) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={[favourites(favs), ...mocks]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/mine']}>
        <TopFavourites wines={top.map(summary)} hasFavourites={favs.length > 0} />
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

/**
 * Opens the editor and waits until the favourites are fetched. Not until their list shows:
 * when every favourite is in the top 4 already, there is no list, only a sentence saying so.
 */
async function openEditor(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Endre topp 4' }));
  await waitFor(() => expect(screen.queryByText('Laster favorittene …')).not.toBeInTheDocument());
}

const chosen = () =>
  within(screen.getByRole('list', { name: 'Din topp 4' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent?.match(/Vin \d+/)?.[0]);
/** What the live regions say. While editing there are two: the frame's and the editor's. */
const announced = () => screen.getAllByRole('status').map((region) => region.textContent);

describe('TopFavourites – «Endre topp 4»', () => {
  it('is only offered when the user has favourites', () => {
    renderTop([], []);
    expect(screen.queryByRole('button', { name: 'Endre topp 4' })).not.toBeInTheDocument();
  });

  it('opens with focus on its heading, the top 4 in order and the other favourites', async () => {
    const { user } = renderTop(['2', '1'], ['1', '2', '3']);

    await openEditor(user);

    expect(screen.getByRole('heading', { level: 3, name: 'Endre topp 4' })).toHaveFocus();
    expect(chosen()).toEqual(['Vin 2', 'Vin 1']);
    const choices = screen.getByRole('list', { name: 'Favorittene dine' });
    expect(within(choices).getByRole('button', { name: 'Legg til Vin 3' })).toBeInTheDocument();
    expect(within(choices).queryByText('Vin 1')).not.toBeInTheDocument();
  });

  it('moves a wine with the keyboard, says so, and keeps focus on the button', async () => {
    const { user } = renderTop(['1', '2', '3'], ['1', '2', '3']);
    await openEditor(user);

    const down = screen.getByRole('button', { name: 'Flytt ned Vin 1' });
    down.focus();
    await user.keyboard('{Enter}');

    expect(chosen()).toEqual(['Vin 2', 'Vin 1', 'Vin 3']);
    expect(announced()).toContain('Vin 1 er flyttet til plass 2.');
    expect(screen.getByRole('button', { name: 'Flytt ned Vin 1' })).toHaveFocus();
  });

  it('cannot move the first wine up, but keeps the button where focus can reach it', async () => {
    const { user } = renderTop(['1', '2'], ['1', '2']);
    await openEditor(user);

    const up = screen.getByRole('button', { name: 'Flytt opp Vin 1' });
    expect(up).toHaveAttribute('aria-disabled', 'true');
    await user.click(up);
    expect(chosen()).toEqual(['Vin 1', 'Vin 2']);
  });

  it('adds a favourite last, and moves focus to the next one in the list', async () => {
    const { user } = renderTop(['1'], ['1', '2', '3']);
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Legg til Vin 2' }));

    expect(chosen()).toEqual(['Vin 1', 'Vin 2']);
    expect(announced()).toContain('Vin 2 er lagt til på plass 2.');
    expect(screen.getByRole('button', { name: 'Legg til Vin 3' })).toHaveFocus();
  });

  it('adds no fifth wine, and says why', async () => {
    const { user } = renderTop(['1', '2', '3', '4'], ['1', '2', '3', '4', '5']);
    await openEditor(user);

    const add = screen.getByRole('button', { name: 'Legg til Vin 5' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription(
      'Topp 4 er full. Ta ut en vin for å legge til en annen.',
    );
    await user.click(add);
    expect(chosen()).toEqual(['Vin 1', 'Vin 2', 'Vin 3', 'Vin 4']);
  });

  it('takes a wine out, and moves focus to the next «Ta ut»', async () => {
    const { user } = renderTop(['1', '2', '3'], ['1', '2', '3']);
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Ta ut Vin 2' }));

    expect(chosen()).toEqual(['Vin 1', 'Vin 3']);
    expect(announced()).toContain('Vin 2 er tatt ut av topp 4.');
    expect(screen.getByRole('button', { name: 'Ta ut Vin 3' })).toHaveFocus();
  });

  it('saves the new order, says so, and goes back to «Endre topp 4»', async () => {
    const { mock, sent } = setTop(['2', '1']);
    const { user } = renderTop(['1', '2'], ['1', '2'], [mock]);
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Flytt ned Vin 1' }));
    await user.click(screen.getByRole('button', { name: 'Lagre topp 4' }));

    expect(await screen.findByRole('button', { name: 'Endre topp 4' })).toHaveFocus();
    expect(sent).toHaveBeenCalledOnce();
    expect(announced()).toContain('Topp 4 er lagret.');
  });

  it('sends nothing on «Avbryt», and goes back to «Endre topp 4»', async () => {
    const { user } = renderTop(['1', '2'], ['1', '2']);
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Ta ut Vin 1' }));
    await user.click(screen.getByRole('button', { name: 'Avbryt' }));

    expect(screen.getByRole('button', { name: 'Endre topp 4' })).toHaveFocus();
    const places = within(screen.getByRole('list', { name: 'Topp 4 favoritter' })).getAllByRole(
      'link',
    );
    expect(places.map((link) => link.textContent)).toEqual(['Vin 1', 'Vin 2']);
  });

  it('stays open and says why when saving fails', async () => {
    const { mock } = setTop(['1'], new TypeError('Failed to fetch'));
    const { user } = renderTop(['1'], ['1'], [mock]);
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Lagre topp 4' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke lagret topp 4.');
    expect(screen.getByRole('heading', { name: 'Endre topp 4' })).toBeInTheDocument();
  });

  it('says which problem it is when the API refuses the top 4', async () => {
    const refused = {
      request: { query: SET_TOP_FAVOURITES_MUTATION, variables: { wineIds: ['1'] } },
      result: {
        errors: [{ message: 'Only favourites', extensions: { code: 'BAD_USER_INPUT' } }],
      },
    };
    const { user } = renderTop(['1'], ['1'], [refused]);
    await openEditor(user);

    await user.click(screen.getByRole('button', { name: 'Lagre topp 4' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'en av vinene er ikke lenger blant favorittene dine',
    );
  });

  it('has no axe violations while editing', async () => {
    const { user, container } = renderTop(['1', '2', '3', '4'], ['1', '2', '3', '4', '5']);
    await openEditor(user);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Endre topp 4' })).toHaveFocus(),
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
