import { useId, useRef, useState, type FormEvent } from 'react';
import { ERROR_DETAILS } from '../../../lib/errors';
import { reasonFailure, type AuthFailure } from '../api/authMessages';
import type { Credentials } from '../AuthContext';
import {
  normalizeUsername,
  PASSWORD_MIN_LENGTH,
  validateCredentials,
  type CredentialsField,
} from '../credentials';
import styles from './AuthForm.module.css';

interface AuthFormProps {
  mode: 'login' | 'register';
  /** Resolves with a Norwegian message (and its field) when it fails, and null when it worked. */
  onSubmit: (credentials: Credentials) => Promise<AuthFailure | null>;
}

type FieldErrors = Partial<Record<CredentialsField, string>>;

const FIELDS: CredentialsField[] = ['username', 'password'];

const TEXTS = {
  login: { submit: 'Logg inn', working: 'Logger inn …' },
  register: { submit: 'Lag bruker', working: 'Lager bruker …' },
};

/**
 * Username and password. The same form for logging in and creating a user.
 *
 * The form checks the rules itself (noValidate), so every message is in Norwegian. A message
 * about one field is shown under it and linked with aria-describedby, and focus moves to the
 * first field with an error. Messages that belong to no field are announced with role="alert".
 */
export function AuthForm({ mode, onSubmit }: AuthFormProps) {
  const [values, setValues] = useState<Credentials>({ username: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [working, setWorking] = useState(false);
  const id = useId();
  // Two plain refs, passed straight to `ref`. Keeping them in an object and reading
  // `inputs.password` while rendering breaks the react-hooks/refs rule (React Compiler).
  const usernameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const isRegister = mode === 'register';

  /** Shows the messages and moves focus to the first field that has one. */
  function showFieldErrors(errors: FieldErrors) {
    setFieldErrors(errors);
    const first = FIELDS.find((field) => errors[field]);
    if (first === 'username') usernameInput.current?.focus();
    else if (first === 'password') passwordInput.current?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    setFormError('');

    const reasons = validateCredentials(mode, values);
    const errors: FieldErrors = {};
    for (const field of FIELDS) {
      const reason = reasons[field];
      if (reason) errors[field] = reasonFailure(reason).message;
    }
    showFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setWorking(true);
    let failure: AuthFailure | null;
    try {
      failure = await onSubmit({
        username: normalizeUsername(values.username),
        password: values.password,
      });
    } catch {
      // onSubmit should answer with a message, but if it throws, the form must not stay stuck.
      failure = { message: ERROR_DETAILS.unknown };
    } finally {
      // Also when onSubmit throws, so the button never stays at «Logger inn …».
      setWorking(false);
    }

    if (failure?.field) {
      const errors: FieldErrors = {};
      errors[failure.field] = failure.message;
      showFieldErrors(errors);
    } else if (failure) {
      setFormError(failure.message);
    }
  }

  function update(field: CredentialsField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    // The old message no longer fits what the user is typing.
    if (fieldErrors[field]) setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  /** The id of the help text (registration only) and of the error, when they are shown. */
  function describedBy(field: CredentialsField) {
    const ids = [isRegister && `${id}-${field}-help`, fieldErrors[field] && `${id}-${field}-error`];
    return ids.filter(Boolean).join(' ') || undefined;
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.field}>
        <label htmlFor={`${id}-username`}>Brukernavn</label>
        {isRegister && (
          <p id={`${id}-username-help`} className={styles.help}>
            3–30 tegn: bokstavene a–z, tall og understrek. Store bokstaver blir små.
          </p>
        )}
        <input
          ref={usernameInput}
          id={`${id}-username`}
          name="username"
          value={values.username}
          onChange={(event) => update('username', event.target.value)}
          className={styles.input}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={fieldErrors.username ? true : undefined}
          aria-describedby={describedBy('username')}
        />
        {fieldErrors.username && (
          <p id={`${id}-username-error`} className={styles.fieldError}>
            {fieldErrors.username}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-password`}>Passord</label>
        {isRegister && (
          <p id={`${id}-password-help`} className={styles.help}>
            Minst {PASSWORD_MIN_LENGTH} tegn.
          </p>
        )}
        <input
          ref={passwordInput}
          id={`${id}-password`}
          name="password"
          type="password"
          value={values.password}
          onChange={(event) => update('password', event.target.value)}
          className={styles.input}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          required
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={describedBy('password')}
        />
        {fieldErrors.password && (
          <p id={`${id}-password-error`} className={styles.fieldError}>
            {fieldErrors.password}
          </p>
        )}
      </div>

      {/* Always in the DOM, so screen readers announce the message when it appears. */}
      <p role="alert" className={styles.error}>
        {formError}
      </p>

      {/* aria-disabled instead of disabled: a disabled button loses focus while the request runs. */}
      <button type="submit" className={styles.submit} aria-disabled={working || undefined}>
        {working ? TEXTS[mode].working : TEXTS[mode].submit}
      </button>
    </form>
  );
}
