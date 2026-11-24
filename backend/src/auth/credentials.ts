// Rules for usernames and passwords. The frontend has the same limits in
// frontend/src/features/auth/credentials.ts, so change both together.
import { invalidCredentialsInput } from './errors';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
/** Lowercase letters a-z, digits and underscore, so usernames work in URLs such as /bruker/ola. */
export const USERNAME_PATTERN = /^[a-z0-9_]+$/;

// NIST SP 800-63B: at least 8 characters, allow long passwords, no rules about character types.
// The upper limit stops very long inputs from making the hashing slow.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export interface CredentialsInput {
  username: string;
  password: string;
}

/** "  Ola_N " → "ola_n". Usernames are unique regardless of case. */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/** For registration. Returns the cleaned input, or throws BAD_USER_INPUT with `field` and `reason`. */
export function validateCredentials(input: CredentialsInput): CredentialsInput {
  const username = normalizeUsername(input.username);
  const { password } = input; // Never trimmed: spaces are allowed in passwords.

  if (username.length < USERNAME_MIN_LENGTH) {
    throw invalidCredentialsInput(
      'username',
      'USERNAME_TOO_SHORT',
      `The username needs at least ${USERNAME_MIN_LENGTH} characters.`,
    );
  }
  if (username.length > USERNAME_MAX_LENGTH) {
    throw invalidCredentialsInput(
      'username',
      'USERNAME_TOO_LONG',
      `The username can have at most ${USERNAME_MAX_LENGTH} characters.`,
    );
  }
  if (!USERNAME_PATTERN.test(username)) {
    throw invalidCredentialsInput(
      'username',
      'USERNAME_INVALID_CHARACTERS',
      'The username can only contain a-z, 0-9 and _.',
    );
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw invalidCredentialsInput(
      'password',
      'PASSWORD_TOO_SHORT',
      `The password needs at least ${PASSWORD_MIN_LENGTH} characters.`,
    );
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    throw invalidCredentialsInput(
      'password',
      'PASSWORD_TOO_LONG',
      `The password can have at most ${PASSWORD_MAX_LENGTH} characters.`,
    );
  }

  return { username, password };
}
