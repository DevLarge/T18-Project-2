import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { LocationProbe } from './LocationProbe';

/**
 * Rendrer et element inne i en MemoryRouter.
 * Bruk `screen.getByTestId('location')` for å sjekke navigasjon.
 */
export function renderWithRouter(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
  const user = userEvent.setup();
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="*" element={ui} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>,
  );
  return { user, ...result };
}
