import { useId, useState, type FormEvent } from 'react';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, USERNAME_PATTERN } from '../api/authMessages';
import type { Credentials } from '../AuthContext';
import styles from './AuthForm.module.css';

interface AuthFormProps {
  mode: 'login' | 'register';
  /** Returns a Norwegian message when it fails, and null when it worked. */
  onSubmit: (credentials: Credentials) => Promise<string | null>;
}

const TEXTS = {
  login: { submit: 'Logg inn', working: 'Logger inn …' },
  register: { submit: 'Lag bruker', working: 'Lager bruker …' },
};

/** Username and password. The same form for logging in and creating a user. */
export function AuthForm({ mode, onSubmit }: AuthFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const usernameId = useId();
  const passwordId = useId();
  const helpId = useId();
  const passwordHelpId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    setError('');
    setWorking(true);
    const message = await onSubmit({ username: username.trim().toLowerCase(), password });
    setWorking(false);
    if (message) setError(message);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.field}>
        <label htmlFor={usernameId}>Brukernavn</label>
        <input
          id={usernameId}
          name="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className={styles.input}
          autoComplete="username"
          // The browser checks this before the request, with the same rule as the backend.
          pattern={mode === 'register' ? USERNAME_PATTERN : undefined}
          aria-describedby={mode === 'register' ? helpId : undefined}
          required
        />
        {mode === 'register' && (
          <p id={helpId} className={styles.help}>
            3–30 tegn: små bokstaver, tall og understrek.
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={passwordId}>Passord</label>
        <input
          id={passwordId}
          name="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={styles.input}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          minLength={mode === 'register' ? PASSWORD_MIN_LENGTH : undefined}
          maxLength={PASSWORD_MAX_LENGTH}
          aria-describedby={mode === 'register' ? passwordHelpId : undefined}
          required
        />
        {mode === 'register' && (
          <p id={passwordHelpId} className={styles.help}>
            Minst {PASSWORD_MIN_LENGTH} tegn.
          </p>
        )}
      </div>

      {/* Always in the DOM, so screen readers announce the message when it appears. */}
      <p role="alert" className={styles.error}>
        {error}
      </p>

      {/*
       * aria-disabled instead of disabled: a disabled button loses focus, and after a
       * failed login the user would have to find the form again. handleSubmit ignores
       * clicks while a request is running.
       */}
      <button type="submit" className={styles.submit} aria-disabled={working}>
        {working ? TEXTS[mode].working : TEXTS[mode].submit}
      </button>
    </form>
  );
}
