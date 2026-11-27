import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { focusHeadingWhenReady } from '../../lib/focus';
import { AppLayout } from './AppLayout';
import { MockedProvider } from '@apollo/client/testing/react';
import { AuthProvider } from '../../features/auth/AuthProvider';
import { ME_QUERY } from '../../features/auth/api/authQueries';

/** The header shows who is logged in, so the layout needs Apollo and AuthProvider. */
const notLoggedIn = { request: { query: ME_QUERY }, result: { data: { me: null } } };

function Broken(): never {
  throw new TypeError('Failed to fetch dynamically imported module: /project2/assets/Feil.js');
}

function renderApp(route = '/') {
  return render(
    <MockedProvider mocks={[notLoggedIn]}>
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<h1>Forside</h1>} />
              <Route path="sok" element={<h1>Søk</h1>} />
              <Route path="mine" element={<h1>Mine</h1>} />
              <Route path="feil" element={<Broken />} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
}

describe('AppLayout', () => {
  it('har «Hopp til hovedinnhold» som første lenke', async () => {
    renderApp();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Hopp til hovedinnhold' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Hopp til hovedinnhold' })).toHaveAttribute(
      'href',
      '#main',
    );
  });

  it('har landemerker for header, navigasjon, main og footer', () => {
    renderApp();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Hovedmeny' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Drikk med måte');
  });

  it('har fargetema-valget i headeren', () => {
    renderApp();
    expect(
      within(screen.getByRole('banner')).getByRole('group', { name: 'Fargetema' }),
    ).toBeInTheDocument();
  });

  it.each(['/', '/sok'])('skjuler headersøket på %s, som har sitt eget søkefelt', (route) => {
    renderApp(route);
    expect(screen.queryByRole('search', { name: 'Søk i toppmenyen' })).not.toBeInTheDocument();
  });

  it('viser headersøket på andre sider', () => {
    renderApp('/mine');
    expect(screen.getByRole('search', { name: 'Søk i toppmenyen' })).toBeInTheDocument();
  });

  it('åpner og lukker menyen med «Meny»-knappen', async () => {
    const user = userEvent.setup();
    renderApp('/mine');
    const button = screen.getByRole('button', { name: 'Meny' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAttribute('aria-controls', 'header-menu');

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('lukker menyen med Escape og setter fokus tilbake på knappen', async () => {
    const user = userEvent.setup();
    renderApp('/mine');
    const button = screen.getByRole('button', { name: 'Meny' });
    await user.click(button);
    await user.tab();
    expect(button).not.toHaveFocus();

    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('lukker menyen når brukeren går til en annen side', async () => {
    const user = userEvent.setup();
    renderApp('/mine');
    await user.click(screen.getByRole('button', { name: 'Meny' }));
    await user.click(screen.getByRole('link', { name: 'Utforsk' }));
    expect(screen.getByRole('button', { name: 'Meny' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('venter på h1 som dukker opp senere (lazy-lastede sider)', async () => {
    const main = document.createElement('main');
    document.body.append(main);
    focusHeadingWhenReady(main);
    const h1 = document.createElement('h1');
    h1.textContent = 'Lastet';
    main.append(h1);
    await waitFor(() => expect(h1).toHaveFocus());
    main.remove();
  });

  it('flytter fokus til h1 etter navigasjon', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await user.click(screen.getByRole('link', { name: 'Utforsk' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Søk' })).toHaveFocus();
  });

  it('viser en feilside i stedet for en blank side når en side ikke lastes', async () => {
    // React logs the caught error. That is expected here, so it is kept out of the test output.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const user = userEvent.setup();
    renderApp('/feil');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Siden kunne ikke vises' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke kontakt med serveren');
    expect(screen.getByRole('banner')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Utforsk' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Søk' })).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
