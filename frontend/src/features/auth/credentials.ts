// The rules for usernames and passwords, checked in the browser before anything is sent.
// The backend has the same rules in backend/src/auth/credentials.ts and checks them again,
// so change both together.
import type { Credentials } from './AuthContext';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
const USERNAME_CHARACTERS = /^[a-z0-9_]+$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type CredentialsField = 'username' | 'password';

/** The same names as `extensions.reason` from the API, plus the two "required" checks. */
export type CredentialsReason =
  | 'USERNAME_REQUIRED'
  | 'PASSWORD_REQUIRED'
  | 'USERNAME_TOO_SHORT'
  | 'USERNAME_TOO_LONG'
  | 'USERNAME_INVALID_CHARACTERS'
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_TOO_LONG';

export type FieldReasons = Partial<Record<CredentialsField, CredentialsReason>>;

/** "  Kari " → "kari". The API stores usernames like this, so capital letters are allowed. */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * Login only checks that both fields are filled in: a wrong username or password is for the
 * API to reject. Registration checks every rule. The password is never trimmed.
 */
export function validateCredentials(
  mode: 'login' | 'register',
  { username, password }: Credentials,
): FieldReasons {
  const reasons: FieldReasons = {};
  const name = normalizeUsername(username);

  if (!name) reasons.username = 'USERNAME_REQUIRED';
  else if (mode === 'register') {
    if (name.length < USERNAME_MIN_LENGTH) reasons.username = 'USERNAME_TOO_SHORT';
    else if (name.length > USERNAME_MAX_LENGTH) reasons.username = 'USERNAME_TOO_LONG';
    else if (!USERNAME_CHARACTERS.test(name)) reasons.username = 'USERNAME_INVALID_CHARACTERS';
  }

  if (!password) reasons.password = 'PASSWORD_REQUIRED';
  else if (mode === 'register') {
    if (password.length < PASSWORD_MIN_LENGTH) reasons.password = 'PASSWORD_TOO_SHORT';
    else if (password.length > PASSWORD_MAX_LENGTH) reasons.password = 'PASSWORD_TOO_LONG';
  }

  return reasons;
}
