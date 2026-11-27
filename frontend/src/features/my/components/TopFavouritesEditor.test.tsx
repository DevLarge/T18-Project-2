import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { createApolloCache } from '../../../lib/apollo';
import type { WineSummary } from '../../../lib/types';
import { TEST_USER } from '../../../test/authMocks';
import { HELD_BACK } from '../../../test/heldBack';
import { MY_WINE_LIST_QUERY } from '../../lists/api/myWineListQuery';
import { LIST_PAGE_SIZE } from '../../lists/api/useMyWineList';
import { SET_TOP_FAVOURITES_MUTATION } from '../api/topFavouritesMutation';
import { TopFavouritesEditor } from './TopFavouritesEditor';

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

/** One page of the favourites. `next` is the cursor of a further page. */
function favourites(
  ids: string[],
  { after, next }: { after?: string; next?: string } = {},
): MockLink.MockedResponse {
  return {
    request: {
      query: MY_WINE_LIST_QUERY,
      variables: { list: 'FAVOURITE', first: LIST_PAGE_SIZE, ...(after && { after }) },
    },
    result: {
      data: {
        me: {
          __typename: 'User',
          id: TEST_USER.id,
          wines: {
            __typename: 'WineConnection',
            totalCount: ids.length,
            edges: ids.map((id) => ({ __typename: 'WineEdge', cursor: id, node: apiWine(id) })),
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

function renderEditor(current: string[], mocks: MockLink.MockedResponse[]) {
  const user = userEvent.setup();
  const onSaved = vi.fn();
  render(
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      <TopFavouritesEditor current={current.map(summary)} onSaved={onSaved} onCancel={vi.fn()} />
    </MockedProvider>,
  );
  return { user, onSaved };
}

const chosen = () =>
  within(screen.getByRole('list', { name: 'Din topp 4' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent?.match(/Vin \d+/)?.[0]);
const button = (name: string) => screen.findByRole('button', { name });

describe('TopFavouritesEditor', () => {
  it('moves a wine up, says so, and keeps focus on «Flytt opp»', async () => {
    const { user } = renderEditor(['1', '2', '3'], [favourites(['1', '2', '3'])]);

    await user.click(await button('Flytt opp Vin 3'));

    expect(chosen()).toEqual(['Vin 1', 'Vin 3', 'Vin 2']);
    expect(screen.getByRole('status')).toHaveTextContent('Vin 3 er flyttet til plass 2.');
    expect(screen.getByRole('button', { name: 'Flytt opp Vin 3' })).toHaveFocus();
  });

  it('cannot move the last wine down', async () => {
    const { user } = renderEditor(['1', '2'], [favourites(['1', '2'])]);
    const down = await button('Flytt ned Vin 2');

    await user.click(down);

    expect(down).toHaveAttribute('aria-disabled', 'true');
    expect(chosen()).toEqual(['Vin 1', 'Vin 2']);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('moves focus to the heading when the only wine is taken out', async () => {
    const { user } = renderEditor(['1'], [favourites(['1'])]);

    await user.click(await button('Ta ut Vin 1'));

    expect(screen.getByText('Ingen viner valgt ennå.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Endre topp 4' })).toHaveFocus();
  });

  it('moves focus to the new «Ta ut» when the last favourite is added', async () => {
    const { user } = renderEditor([], [favourites(['1'])]);

    await user.click(await button('Legg til Vin 1'));

    expect(screen.getByText('Alle favorittene dine er med i topp 4.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ta ut Vin 1' })).toHaveFocus();
  });

  it('offers a new attempt when the favourites cannot be fetched', async () => {
    const failed: MockLink.MockedResponse = {
      request: favourites([]).request,
      error: new TypeError('Failed to fetch'),
    };
    const { user } = renderEditor([], [failed, favourites(['1'])]);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vi fikk ikke hentet favorittene dine.',
    );
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));

    expect(await button('Legg til Vin 1')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('fetches more favourites, and moves focus to the first new one', async () => {
    const { user } = renderEditor(
      [],
      [favourites(['1'], { next: '1' }), favourites(['2'], { after: '1' })],
    );

    await user.click(await button('Vis flere favoritter'));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Legg til Vin 2' })).toHaveFocus(),
    );
    expect(screen.getByRole('button', { name: 'Legg til Vin 1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vis flere favoritter' })).not.toBeInTheDocument();
  });

  it('says that more favourites are loading', async () => {
    const { user } = renderEditor(
      [],
      [
        favourites(['1'], { next: '1' }),
        { ...favourites(['2'], { after: '1' }), delay: HELD_BACK },
      ],
    );

    await user.click(await button('Vis flere favoritter'));

    expect(await button('Laster …')).toHaveAttribute('aria-disabled', 'true');
  });

  it('sends the top 4 only once when «Lagre» is pressed again while saving', async () => {
    const sent = vi.fn(() => ({
      data: {
        setTopFavourites: { __typename: 'User', id: TEST_USER.id, topFavourites: [apiWine('1')] },
      },
    }));
    const save: MockLink.MockedResponse = {
      request: { query: SET_TOP_FAVOURITES_MUTATION, variables: { wineIds: ['1'] } },
      result: sent,
      delay: 500,
    };
    const { user, onSaved } = renderEditor(['1'], [favourites(['1']), save]);

    await user.click(await button('Lagre topp 4'));
    const saving = screen.getByRole('button', { name: 'Lagrer …' });
    expect(saving).toHaveAttribute('aria-disabled', 'true');
    await user.click(saving);

    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(sent).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
