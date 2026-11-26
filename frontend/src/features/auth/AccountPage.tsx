import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import type { AuthFailure } from './api/authMessages';
import { AuthForm } from './components/AuthForm';
import type { Credentials } from './AuthContext';
import { useAuth } from './useAuth';
import styles from './AccountPage.module.css';

/** Where to go after logging in: back where the user came from, or to «Min side». */
function nextPage(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')
    ? from
    : '/mine';
}

export default function AccountPage() {
  const [logoutError, setLogoutError] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousMode = useRef(mode);
  const { user, loading, login, register, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  useDocumentTitle(user ? 'Min konto' : mode === 'login' ? 'Logg inn' : 'Lag bruker');

  // Switching between logging in and creating a user replaces the form, like a new page.
  // Focus moves to the new heading, so screen reader users hear which form they are in.
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const heading = headingRef.current;
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }, [mode]);

  async function handleSubmit(credentials: Credentials): Promise<AuthFailure | null> {
    const failure = await (mode === 'login' ? login : register)(credentials);
    if (!failure) await navigate(nextPage(location.state), { replace: true });
    return failure;
  }

  if (loading) {
    return (
      <div className={`container ${styles.page}`}>
        <h1>Konto</h1>
        <p role="status">Laster …</p>
      </div>
    );
  }

  if (user) {
    return (
      <div className={`container ${styles.page}`}>
        <h1>Min konto</h1>
        <p>
          Du er logget inn som <strong>{user.username}</strong>.
        </p>
        <p>
          <Link to="/mine" className={styles.myPage}>
            Gå til Min side
          </Link>
        </p>
        <p role="alert" className={styles.error}>
          {logoutError}
        </p>
        <button
          type="button"
          className={styles.logout}
          onClick={() => void logout().then((message) => setLogoutError(message ?? ''))}
        >
          Logg ut
        </button>
      </div>
    );
  }

  return (
    <div className={`container ${styles.page}`}>
      <h1 ref={headingRef}>{mode === 'login' ? 'Logg inn' : 'Lag bruker'}</h1>
      <p className={styles.intro}>
        {mode === 'login'
          ? 'Logg inn for å ta vare på dommene og listene dine.'
          : 'Du trenger bare et brukernavn og et passord. Vi lagrer ingen e-postadresse.'}
      </p>

      {/* A new key clears the fields when switching, so a password is never left behind. */}
      <AuthForm key={mode} mode={mode} onSubmit={handleSubmit} />

      <p className={styles.switch}>
        {mode === 'login' ? 'Har du ikke bruker? ' : 'Har du bruker fra før? '}
        <button
          type="button"
          className={styles.link}
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        >
          {mode === 'login' ? 'Lag bruker' : 'Logg inn'}
        </button>
      </p>
    </div>
  );
}
