import { Suspense } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { createApolloCache } from '../lib/apollo';
import { searchMock } from '../test/searchMocks';
import { AppRoutes } from './App';

function renderRoute(route: string) {
  render(
    <MockedProvider mocks={[searchMock(() => 1).mock]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={[route]}>
        <Suspense fallback={null}>
          <AppRoutes />
        </Suspense>
      </MemoryRouter>
    </MockedProvider>,
  );
}

describe('AppRoutes', () => {
  it.each([
    ['/finnes-ikke', 'Fant ikke siden'],
    ['/vin/abc', 'Fant ikke vinen'],
    ['/mine', 'Mine anmeldelser'],
  ])('shows the right page for %s', async (route, heading) => {
    renderRoute(route);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('loads the search page lazily', async () => {
    renderRoute('/sok');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Utforsk viner' }),
    ).toBeInTheDocument();
  });
});
