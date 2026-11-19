import { afterEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import MyPage from './MyPage';
import { wishlistQuery, wishlistVariables } from './api/wishlistQuery';

const WISHLIST_KEY = 'kk:wishlist';

const apiWine = (id: string, name: string, type = 'Red') => ({
  __typename: 'Wine',
  id,
  name,
  type,
  grapes: ['Merlot'],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Produsent',
  communityRating: 4.2,
  communityRatingCount: 12,
  myLists: [],
});

/** One answer for the wines on the list, in the order the page asks for them. */
function wines(saved: { id: string; name: string }[]): MockLink.MockedResponse {
  const ids = saved.map((wine) => wine.id);
  return {
    request: { query: wishlistQuery(ids), variables: wishlistVariables(ids) },
    result: {
      data: Object.fromEntries(
        saved.map((wine, index) => [`wine${index}`, apiWine(wine.id, wine.name)]),
      ),
    },
  };
}

/** The hearts are stored newest last, and the page shows them newest first. */
function save(ids: string[]) {
  window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
}

function renderPage(mocks: MockLink.MockedResponse[]) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      <MemoryRouter>
        <MyPage />
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

afterEach(() => window.localStorage.clear());

describe('MyPage', () => {
  it('explains the empty list and links to the search', () => {
    renderPage([]);
    expect(screen.getByText(/Du har ikke lagret noen viner ennå/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Utforsk viner' })).toHaveAttribute('href', '/sok');
    expect(document.title).toBe('Mine anmeldelser – Kork & Krone');
  });

  it('shows the saved wines, newest first', async () => {
    save(['100062', '111427']);
    renderPage([
      wines([
        { id: '111427', name: 'Chianti' },
        { id: '100062', name: 'Origem Merlot' },
      ]),
    ]);

    const list = await screen.findByRole('list', { name: 'Viner du vil prøve' });
    const names = within(list)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(names).toEqual(['Chianti', 'Origem Merlot']);
    expect(screen.getByText('2 viner')).toBeInTheDocument();
  });

  it('removes a wine from the list when the heart is clicked again', async () => {
    save(['100062']);
    const { user } = renderPage([wines([{ id: '100062', name: 'Origem Merlot' }])]);

    await user.click(await screen.findByRole('button', { name: 'Vil prøve Origem Merlot' }));

    expect(screen.getByText(/Du har ikke lagret noen viner ennå/)).toBeInTheDocument();
    // The button the user clicked is gone. The live region says what happened,
    // and focus moves to the heading of the list instead of the top of the page.
    expect(screen.getByRole('status')).toHaveTextContent('Fjernet fra listen. Listen er tom.');
    expect(screen.getByRole('heading', { level: 2, name: 'Vil prøve' })).toHaveFocus();
  });

  it('offers a new attempt when the wines cannot be fetched', async () => {
    save(['100062']);
    renderPage([
      {
        request: {
          query: wishlistQuery(['100062']),
          variables: wishlistVariables(['100062']),
        },
        error: new Error('Nede'),
      },
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke hentet vinene');
    expect(screen.getByRole('button', { name: 'Prøv igjen' })).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    save(['100062']);
    const { container } = renderPage([wines([{ id: '100062', name: 'Origem Merlot' }])]);
    await screen.findByRole('list', { name: 'Viner du vil prøve' });
    expect(await axe(container)).toHaveNoViolations();
  });
});
