import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { classifyError, ERROR_DETAILS } from '../../../lib/errors';

/** The rules the backend checks, so the form can say the same thing before asking. */
export const USERNAME_PATTERN = '^[a-z0-9_]{3,30}$';
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const REASONS: Record<string, string> = {
  USERNAME_TOO_SHORT: 'Brukernavnet må ha minst 3 tegn.',
  USERNAME_TOO_LONG: 'Brukernavnet kan ha maks 30 tegn.',
  USERNAME_INVALID_CHARACTERS: 'Brukernavnet kan bare ha små bokstaver, tall og understrek.',
  PASSWORD_TOO_SHORT: `Passordet må ha minst ${PASSWORD_MIN_LENGTH} tegn.`,
  PASSWORD_TOO_LONG: `Passordet kan ha maks ${PASSWORD_MAX_LENGTH} tegn.`,
};

const CODES: Record<string, string> = {
  USERNAME_TAKEN: 'Brukernavnet er opptatt. Prøv et annet.',
  INVALID_CREDENTIALS: 'Feil brukernavn eller passord.',
  TOO_MANY_ATTEMPTS: 'For mange forsøk. Vent litt og prøv igjen.',
  UNAUTHENTICATED: 'Du må være logget inn for å gjøre dette.',
};

/**
 * Turns an error from the API into Norwegian text for the user.
 * The backend only sends codes, so nothing it writes is shown as it is.
 */
export function authErrorMessage(error: unknown): string {
  if (CombinedGraphQLErrors.is(error)) {
    for (const graphQLError of error.errors) {
      const { code, reason } = (graphQLError.extensions ?? {}) as {
        code?: string;
        reason?: string;
      };

      if (reason && REASONS[reason]) return REASONS[reason];
      if (code && CODES[code]) return CODES[code];
    }
  }

  // Offline, server down, and the like: the same text as everywhere else in the app.
  return ERROR_DETAILS[classifyError(error)];
}
