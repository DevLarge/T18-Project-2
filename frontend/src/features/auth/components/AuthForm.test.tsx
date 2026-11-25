import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import type { AuthFailure } from '../api/authMessages';
import { AuthForm } from './AuthForm';

const PASSWORD = 'langt-nok-passord';

/** `result` is what onSubmit resolves with: null when the API said yes. */
function renderForm(mode: 'login' | 'register', result: AuthFailure | null = null) {
  const onSubmit = vi.fn<
    (credentials: { username: string; password: string }) => Promise<AuthFailure | null>
  >(() => Promise.resolve(result));
  const user = userEvent.setup();
  const view = render(<AuthForm mode={mode} onSubmit={onSubmit} />);
  return { user, onSubmit, ...view };
}

const usernameField = () => screen.getByLabelText('Brukernavn');
const passwordField = () => screen.getByLabelText('Passord');

async function fillIn(
  user: ReturnType<typeof userEvent.setup>,
  username: string,
  password: string,
) {
  if (username) await user.type(usernameField(), username);
  if (password) await user.type(passwordField(), password);
}

describe('AuthForm', () => {
  it('shows Norwegian messages under the fields, and moves focus to the first one', async () => {
    const { user, onSubmit } = renderForm('register');
    await user.click(screen.getByRole('button', { name: 'Lag bruker' }));

    expect(usernameField()).toHaveFocus();
    expect(usernameField()).toHaveAttribute('aria-invalid', 'true');
    expect(usernameField()).toHaveAccessibleDescription(/Skriv inn brukernavn\.$/);
    expect(passwordField()).toHaveAccessibleDescription(/Skriv inn passord\.$/);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('allows capital letters and sends the username in lowercase', async () => {
    const { user, onSubmit } = renderForm('register');
    await fillIn(user, ' Kari_N ', PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Lag bruker' }));

    expect(onSubmit).toHaveBeenCalledWith({ username: 'kari_n', password: PASSWORD });
  });

  it('explains a broken rule before anything is sent', async () => {
    const { user, onSubmit } = renderForm('register');
    await fillIn(user, 'kari', 'kort');
    await user.click(screen.getByRole('button', { name: 'Lag bruker' }));

    expect(passwordField()).toHaveFocus();
    expect(passwordField()).toHaveAccessibleDescription(/Passordet må ha minst 8 tegn\.$/);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('removes the message when the user starts typing in the field', async () => {
    const { user } = renderForm('register');
    await user.click(screen.getByRole('button', { name: 'Lag bruker' }));
    await user.type(usernameField(), 'k');

    expect(usernameField()).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText('Skriv inn brukernavn.')).not.toBeInTheDocument();
  });

  it('does not mark the empty fields as invalid before the user has tried to log in', () => {
    renderForm('login');

    expect(usernameField()).toHaveAttribute('aria-invalid', 'false');
    expect(passwordField()).toHaveAttribute('aria-invalid', 'false');
  });

  it('puts an API error about a field next to that field', async () => {
    const { user } = renderForm('register', {
      field: 'username',
      message: 'Brukernavnet er opptatt. Prøv et annet.',
    });
    await fillIn(user, 'kari', PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Lag bruker' }));

    await waitFor(() => expect(usernameField()).toHaveFocus());
    expect(usernameField()).toHaveAccessibleDescription(/Brukernavnet er opptatt/);
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('announces other API errors with role="alert"', async () => {
    const { user } = renderForm('login', { message: 'Feil brukernavn eller passord.' });
    await fillIn(user, 'kari', 'feil-passord');
    await user.click(screen.getByRole('button', { name: 'Logg inn' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Feil brukernavn eller passord.');
  });

  it('keeps the button focusable while the request runs, and ignores a second click', async () => {
    let finish: (result: AuthFailure | null) => void = () => {};
    const onSubmit = vi.fn(() => new Promise<AuthFailure | null>((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<AuthForm mode="login" onSubmit={onSubmit} />);
    await fillIn(user, 'kari', PASSWORD);

    await user.click(screen.getByRole('button', { name: 'Logg inn' }));
    const button = screen.getByRole('button', { name: 'Logger inn …' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveFocus();

    await user.click(button);
    expect(onSubmit).toHaveBeenCalledOnce();
    finish(null);
    await screen.findByRole('button', { name: 'Logg inn' });
  });

  it('is ready again, with a message, when sending fails in a way it did not expect', async () => {
    const onSubmit = vi.fn(() => Promise.reject(new Error('Unexpected')));
    const user = userEvent.setup();
    render(<AuthForm mode="login" onSubmit={onSubmit} />);
    await fillIn(user, 'kari', PASSWORD);

    await user.click(screen.getByRole('button', { name: 'Logg inn' }));

    expect(await screen.findByRole('button', { name: 'Logg inn' })).not.toHaveAttribute(
      'aria-disabled',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Noe uventet gikk galt. Prøv igjen.');
  });

  it('only shows the rules when creating a user', () => {
    renderForm('login');
    expect(usernameField()).not.toHaveAccessibleDescription();
    expect(passwordField()).toHaveAttribute('autocomplete', 'current-password');
  });

  it('has no axe violations, also with messages shown', async () => {
    const { user, container } = renderForm('register');
    await user.click(screen.getByRole('button', { name: 'Lag bruker' }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
