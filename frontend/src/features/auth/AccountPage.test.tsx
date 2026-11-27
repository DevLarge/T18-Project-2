import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { HELD_BACK } from '../../test/heldBack';
import { LocationProbe } from '../../test/LocationProbe';
import AccountPage from './AccountPage';
import { AuthProvider } from './AuthProvider';
import {
  LOGIN_AS_DEMO_MUTATION,
  LOGIN_MUTATION,
  LOGOUT_MUTATION,
  ME_QUERY,
  REGISTER_MUTATION,
} from './api/authQueries';

const USER = {
  __typename: 'User',
  id: '1',
  username: 'student',
  createdAt: '2026-11-16T12:00:00.000Z',
};

const DEMO = { ...USER, id: '2', username: 'demo' };

const CREDENTIALS = { username: 'student', password: 'hemmelig123' };

/** Who is logged in when the page opens. */
function me(user: typeof USER | typeof DEMO | null): MockLink.MockedResponse {
  return { request: { query: ME_QUERY }, result: { data: { me: user } } };
}

function login(result: MockLink.MockedResponse['result'] | Error): MockLink.MockedResponse {
  const request = { query: LOGIN_MUTATION, variables: { input: CREDENTIALS } };
  return result instanceof Error ? { request, error: result } : { request, result };
}

function renderPage(mocks: MockLink.MockedResponse[], state?: { from: string }) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      <MemoryRouter initialEntries={[{ pathname: '/konto', state }]}>
        <AuthProvider>
          <Routes>
            <Route path="konto" element={<AccountPage />} />
            <Route path="mine" element={<h1>Min side</h1>} />
            <Route path="vin/:id" element={<h1>Vinen</h1>} />
          </Routes>
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

/** Fills in the form and submits it. */
async function signIn(user: ReturnType<typeof userEvent.setup>, button: string) {
  await user.type(await screen.findByLabelText('Brukernavn'), CREDENTIALS.username);
  await user.type(screen.getByLabelText('Passord'), CREDENTIALS.password);
  await user.click(screen.getByRole('button', { name: button }));
}

describe('AccountPage', () => {
  it('logs in and goes to «Min side»', async () => {
    // After the login, the cache starts over and `me` is fetched again as the new user.
    const { user } = renderPage([me(null), login({ data: { login: USER } }), me(USER)]);

    await signIn(user, 'Logg inn');

    expect(await screen.findByRole('heading', { level: 1, name: 'Min side' })).toBeInTheDocument();
  });

  it('shows a Norwegian message when the password is wrong', async () => {
    const { user } = renderPage([
      me(null),
      {
        request: { query: LOGIN_MUTATION, variables: { input: CREDENTIALS } },
        result: {
          errors: [{ message: 'Invalid credentials', extensions: { code: 'INVALID_CREDENTIALS' } }],
        },
      },
    ]);

    await signIn(user, 'Logg inn');

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Feil brukernavn eller passord.'),
    );
    // The button is never disabled, so the user is still in the form and can try again.
    expect(screen.getByRole('button', { name: 'Logg inn' })).toHaveFocus();
  });

  it('moves focus to the new heading when switching to «Lag bruker»', async () => {
    const { user } = renderPage([me(null)]);

    await user.click(await screen.findByRole('button', { name: 'Lag bruker' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Lag bruker' })).toHaveFocus();
    expect(document.title).toBe('Lag bruker – Kork & Krone');
    // The rules are read together with the fields, not only seen under them.
    expect(screen.getByLabelText('Brukernavn')).toHaveAccessibleDescription(
      '3–30 tegn: bokstavene a–z, tall og understrek. Store bokstaver blir små.',
    );
    expect(screen.getByLabelText('Passord')).toHaveAccessibleDescription('Minst 8 tegn.');
  });

  it('explains which rule the username broke', async () => {
    const { user } = renderPage([
      me(null),
      {
        request: { query: REGISTER_MUTATION, variables: { input: CREDENTIALS } },
        result: {
          errors: [
            {
              message: 'Invalid username',
              extensions: { code: 'BAD_USER_INPUT', reason: 'USERNAME_INVALID_CHARACTERS' },
            },
          ],
        },
      },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Lag bruker' }));
    await signIn(user, 'Lag bruker');

    // A broken rule is shown next to the field it is about, not as a general error.
    await waitFor(() =>
      expect(screen.getByLabelText('Brukernavn')).toHaveAccessibleDescription(
        /bokstavene a–z, tall og understrek\.$/,
      ),
    );
  });

  it('says who is logged in, and can log out', async () => {
    const { user } = renderPage([
      me(USER),
      { request: { query: LOGOUT_MUTATION }, result: { data: { logout: true } } },
      me(null),
    ]);

    expect(await screen.findByText('student')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Logg ut' }));

    // The page re-renders while `me` is fetched again, so look the button up each time.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Logg inn' })).toBeInTheDocument(),
    );
    expect(screen.queryByText('student')).not.toBeInTheDocument();
  });

  it('stays logged in and says so when logging out fails', async () => {
    const { user } = renderPage([
      me(USER),
      { request: { query: LOGOUT_MUTATION }, error: new TypeError('Failed to fetch') },
    ]);

    expect(await screen.findByText('student')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Logg ut' }));

    // Only the server can clear the session cookie, so a failed logout must not look like it worked.
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke kontakt med serveren'),
    );
    expect(screen.getByText('student')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Logg ut' })).toBeInTheDocument();
  });

  it('tells the user when the server cannot be reached', async () => {
    const { user } = renderPage([me(null), login(new TypeError('Failed to fetch'))]);

    await signIn(user, 'Logg inn');

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke kontakt med serveren'),
    );
  });

  it('logs in as the demo user with one click, without a password', async () => {
    const { user } = renderPage([
      me(null),
      { request: { query: LOGIN_AS_DEMO_MUTATION }, result: { data: { loginAsDemo: DEMO } } },
      me(DEMO),
    ]);

    await user.click(await screen.findByRole('button', { name: 'Logg inn som demobruker' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Min side' })).toBeInTheDocument();
  });

  it('says so when the demo user has not been set up', async () => {
    const { user } = renderPage([
      me(null),
      {
        request: { query: LOGIN_AS_DEMO_MUTATION },
        result: {
          errors: [{ message: 'No demo user', extensions: { code: 'DEMO_USER_MISSING' } }],
        },
      },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Logg inn som demobruker' }));

    // The form has its own alert, always in the DOM, so look inside the demo section.
    const demo = screen.getByRole('region', { name: 'Vil du bare prøve?' });
    await waitFor(() =>
      expect(within(demo).getByRole('alert')).toHaveTextContent('Demobrukeren er ikke satt opp'),
    );
  });

  it('only offers the demo user when logging in, not when creating a user', async () => {
    const { user } = renderPage([me(null)]);

    await user.click(await screen.findByRole('button', { name: 'Lag bruker' }));

    expect(
      screen.queryByRole('button', { name: 'Logg inn som demobruker' }),
    ).not.toBeInTheDocument();
  });

  it('tells the demo user that the account is shared, and nobody else', async () => {
    renderPage([me(DEMO)]);
    expect(await screen.findByText('Du er logget inn som demobruker.')).toBeInTheDocument();
  });

  it('shows no demo notice for an ordinary user', async () => {
    renderPage([me(USER)]);
    expect(await screen.findByText('student')).toBeInTheDocument();
    expect(screen.queryByText(/demobruker/)).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderPage([me(null)]);
    await screen.findByLabelText('Brukernavn');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('goes back to the page the user came from after logging in', async () => {
    const { user } = renderPage([me(null), login({ data: { login: USER } }), me(USER)], {
      from: '/vin/7?fra=sok',
    });

    await signIn(user, 'Logg inn');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/vin/7?fra=sok'));
  });

  it.each(['//example.com', 'https://example.com'])(
    'goes to «Min side», not to another site, when asked to return to %s',
    async (from) => {
      const { user } = renderPage([me(null), login({ data: { login: USER } }), me(USER)], { from });

      await signIn(user, 'Logg inn');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Min side' }),
      ).toBeInTheDocument();
    },
  );

  it('ignores a second click on the demo button while logging in', async () => {
    const { user } = renderPage([
      me(null),
      // Only one answer: a second request would fail and show an error.
      {
        request: { query: LOGIN_AS_DEMO_MUTATION },
        result: { data: { loginAsDemo: DEMO } },
        delay: HELD_BACK,
      },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Logg inn som demobruker' }));
    const working = screen.getByRole('button', { name: 'Logger inn …' });
    await user.click(working);

    // A second request would fail at once, so give it time to show up.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(working).toHaveAttribute('aria-busy', 'true');
    const demo = screen.getByRole('region', { name: 'Vil du bare prøve?' });
    expect(within(demo).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('switches back from «Lag bruker» to «Logg inn»', async () => {
    const { user } = renderPage([me(null)]);

    await user.click(await screen.findByRole('button', { name: 'Lag bruker' }));
    await user.click(screen.getByRole('button', { name: 'Logg inn' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Logg inn' })).toHaveFocus();
  });

  it('counts the login as done when the new user cannot be fetched right after', async () => {
    const { user } = renderPage([
      me(null),
      login({ data: { login: USER } }),
      { request: { query: ME_QUERY }, error: new TypeError('Failed to fetch') },
    ]);

    await signIn(user, 'Logg inn');

    expect(await screen.findByRole('heading', { level: 1, name: 'Min side' })).toBeInTheDocument();
  });
});
