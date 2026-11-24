import { Suspense } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { createApolloCache } from '../lib/apollo';
import { searchMock } from '../test/searchMocks';
import { AppRoutes } from './App';
import { AuthProvider } from '../features/auth/AuthProvider';
import { ME_QUERY } from '../features/auth/api/authQueries';

/** The header shows who is logged in, so the routes need AuthProvider. */
const notLoggedIn = { request: { query: ME_QUERY }, result: { data: { me: null } } };

function renderRoute(route: string) {
  render(
    <MockedProvider mocks={[searchMock(() => 1).mock, notLoggedIn]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <Suspense fallback={null}>
            <AppRoutes />
          </Suspense>
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
}

const findHeading = (name: string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 5000 });

describe('AppRoutes', () => {
  // Build the lazy pages once, with plenty of time. The tests then check the routes,
  // not how fast the machine is when the whole suite runs at once.
  beforeAll(async () => {
    await Promise.all([
      import('../features/search/SearchPage'),
      import('../features/wine/WinePage'),
      import('../features/my/MyPage'),
      import('../features/my/MyListPage'),
      import('../features/my/MyReviewsPage'),
      import('../features/auth/AccountPage'),
    ]);
  }, 30_000);

  it.each([
    ['/finnes-ikke', 'Fant ikke siden'],
    ['/vin/abc', 'Fant ikke vinen'],
    // Behind login: a visitor is sent to /konto.
    ['/mine', 'Logg inn'],
    ['/mine/favoritter', 'Logg inn'],
    ['/mine/dommer', 'Logg inn'],
  ])('shows the right page for %s', async (route, heading) => {
    renderRoute(route);
    expect(await findHeading(heading)).toBeInTheDocument();
  });

  it('gives the 404 page a way back to the front page and the search', async () => {
    renderRoute('/finnes-ikke');
    expect(await findHeading('Fant ikke siden')).toBeInTheDocument();
    expect(document.title).toBe('Fant ikke siden – Kork & Krone');
    expect(screen.getByRole('link', { name: 'Til forsiden' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Utforsk viner' })).toHaveAttribute('href', '/sok');
  });

  it('loads the search page lazily', async () => {
    renderRoute('/sok');
    expect(await findHeading('Utforsk viner')).toBeInTheDocument();
  });
});
