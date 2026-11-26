import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../../lib/apollo';
import type { WineListName } from '../../../lib/wineLists';
import { LocationProbe } from '../../../test/LocationProbe';
import { ME_QUERY } from '../../auth/api/authQueries';
import { AuthProvider } from '../../auth/AuthProvider';
import { SET_WINE_IN_LIST_MUTATION, WINE_LISTS_FRAGMENT } from '../api/listQueries';
import { WineListButtons } from './WineListButtons';

const WINE_ID = '100062';
const USER = { __typename: 'User', id: '1', username: 'kari', createdAt: '2026-11-19T12:00:00Z' };

const me = (user: typeof USER | null): MockLink.MockedResponse => ({
  request: { query: ME_QUERY },
  result: { data: { me: user } },
});

const setWineInList = (
  list: WineListName,
  inList: boolean,
  myLists: WineListName[],
): MockLink.MockedResponse => ({
  request: { query: SET_WINE_IN_LIST_MUTATION, variables: { wineId: WINE_ID, list, inList } },
  result: { data: { setWineInList: { __typename: 'Wine', id: WINE_ID, myLists } } },
});

function renderButtons(
  mocks: MockLink.MockedResponse[],
  { loggedIn = true, lists = [] as WineListName[] } = {},
) {
  const cache = createApolloCache();
  cache.writeFragment({
    fragment: WINE_LISTS_FRAGMENT,
    data: { __typename: 'Wine', id: WINE_ID, myLists: lists },
  });
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={[me(loggedIn ? USER : null), ...mocks]} cache={cache}>
      <MemoryRouter initialEntries={[`/vin/${WINE_ID}`]}>
        <AuthProvider>
          <Routes>
            <Route path="vin/:id" element={<WineListButtons wineId={WINE_ID} />} />
            <Route path="konto" element={<h1>Logg inn</h1>} />
          </Routes>
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const button = (name: string) => screen.getByRole('button', { name });

describe('WineListButtons', () => {
  it('shows three toggle buttons with visible names, in one named group', async () => {
    renderButtons([], { lists: ['FAVOURITE', 'TRIED'] });

    const group = await screen.findByRole('group', { name: 'Lagre vinen i listene dine' });
    expect(group).toContainElement(button('Favoritt'));
    // Pressed once AuthProvider knows Kari is logged in.
    await waitFor(() => expect(button('Favoritt')).toHaveAttribute('aria-pressed', 'true'));
    expect(button('Vil prøve')).toHaveAttribute('aria-pressed', 'false');
    expect(button('Har prøvd')).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows how the lists work behind a button, closed at first', async () => {
    const { user } = renderButtons([]);
    const toggle = await screen.findByRole('button', { name: 'Slik virker listene' });
    const note = screen.getByText(/Vil du smake den igjen/);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(note).not.toBeVisible();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(note).toBeVisible();
    expect(note).toHaveTextContent(
      '«Har prøvd» tar vinen av «Vil prøve». Vil du smake den igjen, kan du legge den på «Vil prøve» på nytt. Da står den på begge listene.',
    );

    await user.click(toggle);
    expect(note).not.toBeVisible();
  });

  it('keeps a tried wine on «Har prøvd» when it goes back on «Vil prøve»', async () => {
    const { user } = renderButtons([setWineInList('WANT_TO_TRY', true, ['WANT_TO_TRY', 'TRIED'])], {
      lists: ['TRIED'],
    });
    await waitFor(() => expect(button('Har prøvd')).toHaveAttribute('aria-pressed', 'true'));

    await user.click(button('Vil prøve'));

    expect(button('Vil prøve')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Har prøvd')).toHaveAttribute('aria-pressed', 'true');
  });

  it('can be used with the keyboard: Tab to a button, then Space or Enter', async () => {
    const { user } = renderButtons(
      [
        setWineInList('FAVOURITE', true, ['FAVOURITE', 'TRIED']),
        setWineInList('WANT_TO_TRY', true, ['FAVOURITE', 'WANT_TO_TRY', 'TRIED']),
      ],
      { lists: ['TRIED'] },
    );
    // A click before AuthProvider knows who is logged in is ignored, so wait until it does.
    await waitFor(() => expect(button('Har prøvd')).toHaveAttribute('aria-pressed', 'true'));

    await user.tab();
    expect(button('Favoritt')).toHaveFocus();
    await user.keyboard(' ');
    expect(button('Favoritt')).toHaveAttribute('aria-pressed', 'true');

    await user.tab();
    expect(button('Vil prøve')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(button('Vil prøve')).toHaveAttribute('aria-pressed', 'true');
  });

  it('asks a visitor to log in, and sends them to /konto on a click', async () => {
    const { user } = renderButtons([], { loggedIn: false });

    expect(
      await screen.findByText('Logg inn for å lagre vinen. Du kommer tilbake hit etterpå.'),
    ).toBeInTheDocument();
    await user.click(button('Favoritt'));

    expect(await screen.findByRole('heading', { name: 'Logg inn' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/konto');
  });

  it('has no axe violations, for a user and for a visitor', async () => {
    const { container, unmount } = renderButtons([], { lists: ['WANT_TO_TRY'] });
    await waitFor(() => expect(button('Vil prøve')).toHaveAttribute('aria-pressed', 'true'));
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    const visitor = renderButtons([], { loggedIn: false });
    await screen.findByText(/Logg inn for å lagre vinen/);
    expect(await axe(visitor.container)).toHaveNoViolations();
  });
});
