import { Suspense } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { createApolloCache } from '../lib/apollo';
import { searchMock } from '../test/searchMocks';
import App, { AppRoutes } from './App';
import { meMock, TEST_USER } from '../test/authMocks';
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
      import('../features/landing/LandingPage'),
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

  it('keeps the page when the routes are rendered again', async () => {
    const mocks = [meMock()];
    const cache = createApolloCache();
    const routes = () => (
      <MockedProvider mocks={mocks} cache={cache}>
        <MemoryRouter initialEntries={['/finnes-ikke']}>
          <AuthProvider>
            <Suspense fallback={null}>
              <AppRoutes />
            </Suspense>
          </AuthProvider>
        </MemoryRouter>
      </MockedProvider>
    );
    const { rerender } = render(routes());
    await findHeading('Fant ikke siden');

    rerender(routes());

    expect(screen.getByRole('heading', { level: 1, name: 'Fant ikke siden' })).toBeInTheDocument();
  });

  it('loads the search page lazily', async () => {
    renderRoute('/sok');
    expect(await findHeading('Utforsk viner')).toBeInTheDocument();
  });
});

describe('App', () => {
  // The base path from vite.config.ts, as in the browser.
  const base = import.meta.env.BASE_URL;

  afterEach(() => window.history.replaceState(null, '', '/'));

  const app = (user: Parameters<typeof meMock>[0]) => (
    <MockedProvider mocks={[meMock(user)]} cache={createApolloCache()}>
      <AuthProvider>
        <Suspense fallback={null}>
          <App />
        </Suspense>
      </AuthProvider>
    </MockedProvider>
  );

  it.each([
    ['', null, 'Finn vinen medstudentene dine faktisk liker'],
    ['mine', TEST_USER, 'Min side – Kork & Krone'],
    ['mine/favoritter', TEST_USER, 'Favoritter – Kork & Krone'],
    ['mine/dommer', TEST_USER, 'Mine dommer – Kork & Krone'],
  ])('shows the page for «%s» below the base path', async (path, user, expected) => {
    window.history.replaceState(null, '', `${base}${path}`);
    const { rerender } = render(app(user));

    const shown = () =>
      user
        ? expect(document.title).toBe(expected)
        : expect(screen.getByRole('heading', { level: 1, name: expected })).toBeInTheDocument();
    await waitFor(shown, { timeout: 5000 });

    // The same page is still there when the app renders again.
    rerender(app(user));
    shown();
  });
});
