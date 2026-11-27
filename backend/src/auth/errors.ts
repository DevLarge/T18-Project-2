// Error codes the frontend can rely on. The messages are for developers; the frontend shows
// its own Norwegian text based on the code (and on `reason` for BAD_USER_INPUT).
import { GraphQLError } from 'graphql';

export const AuthErrorCode = {
  BAD_USER_INPUT: 'BAD_USER_INPUT',
  USERNAME_TAKEN: 'USERNAME_TAKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOO_MANY_ATTEMPTS: 'TOO_MANY_ATTEMPTS',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  DEMO_USER_MISSING: 'DEMO_USER_MISSING',
} as const;

export type AuthErrorCode = (typeof AuthErrorCode)[keyof typeof AuthErrorCode];

/** Why a username or password was rejected at registration. */
export type CredentialsReason =
  | 'USERNAME_TOO_SHORT'
  | 'USERNAME_TOO_LONG'
  | 'USERNAME_INVALID_CHARACTERS'
  | 'PASSWORD_TOO_SHORT'
  | 'PASSWORD_TOO_LONG';

export function authError(
  code: AuthErrorCode,
  message: string,
  extensions: Record<string, unknown> = {},
) {
  return new GraphQLError(message, { extensions: { code, ...extensions } });
}

export function invalidCredentialsInput(
  field: 'username' | 'password',
  reason: CredentialsReason,
  message: string,
) {
  return authError(AuthErrorCode.BAD_USER_INPUT, message, { field, reason });
}
