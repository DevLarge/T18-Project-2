import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { LocationProbe } from '../../test/LocationProbe';
import AccountPage from './AccountPage';
import { AuthProvider } from './AuthProvider';
import { LOGIN_MUTATION, LOGOUT_MUTATION, ME_QUERY, REGISTER_MUTATION } from './api/authQueries';

const USER = {
  __typename: 'User',
  id: '1',
  username: 'student',
  createdAt: '2026-11-16T12:00:00.000Z',
};

const CREDENTIALS = { username: 'student', password: 'hemmelig123' };

/** Who is logged in when the page opens. */
function me(user: typeof USER | null): MockLink.MockedResponse {
  return { request: { query: ME_QUERY }, result: { data: { me: user } } };
}

function login(result: MockLink.MockedResponse['result'] | Error): MockLink.MockedResponse {
  const request = { query: LOGIN_MUTATION, variables: { input: CREDENTIALS } };
  return result instanceof Error ? { request, error: result } : { request, result };
}

function renderPage(mocks: MockLink.MockedResponse[]) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/konto']}>
        <AuthProvider>
          <Routes>
            <Route path="konto" element={<AccountPage />} />
            <Route path="mine" element={<h1>Mine anmeldelser</h1>} />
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
  it('logs in and goes to «Mine anmeldelser»', async () => {
    // After the login, the cache starts over and `me` is fetched again as the new user.
    const { user } = renderPage([me(null), login({ data: { login: USER } }), me(USER)]);

    await signIn(user, 'Logg inn');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mine anmeldelser' }),
    ).toBeInTheDocument();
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

  it('has no axe violations', async () => {
    const { container } = renderPage([me(null)]);
    await screen.findByLabelText('Brukernavn');
    expect(await axe(container)).toHaveNoViolations();
  });
});
