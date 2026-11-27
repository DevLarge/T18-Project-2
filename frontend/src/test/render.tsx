import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthProvider } from '../features/auth/AuthProvider';
import { createApolloCache } from '../lib/apollo';
import { meMock } from './authMocks';
import { LocationProbe } from './LocationProbe';

/**
 * Renders an element inside a MemoryRouter, with Apollo and login as in the app.
 * Without `mocks`, nobody is logged in. Use `screen.getByTestId('location')` to check navigation.
 */
export function renderWithRouter(
  ui: ReactElement,
  { route = '/', mocks = [meMock()] }: { route?: string; mocks?: MockLink.MockedResponse[] } = {},
) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <Routes>
            <Route path="*" element={ui} />
          </Routes>
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}
