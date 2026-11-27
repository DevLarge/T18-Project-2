import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { classifyError, ERROR_DETAILS } from '../../../lib/errors';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  type CredentialsField,
  type CredentialsReason,
} from '../credentials';

/** A Norwegian message for the user, and the field it belongs to when there is one. */
export interface AuthFailure {
  message: string;
  field?: CredentialsField;
}

export const REASON_MESSAGES: Record<CredentialsReason, string> = {
  USERNAME_REQUIRED: 'Skriv inn brukernavn.',
  PASSWORD_REQUIRED: 'Skriv inn passord.',
  USERNAME_TOO_SHORT: `Brukernavnet må ha minst ${USERNAME_MIN_LENGTH} tegn.`,
  USERNAME_TOO_LONG: `Brukernavnet kan ha maks ${USERNAME_MAX_LENGTH} tegn.`,
  USERNAME_INVALID_CHARACTERS: 'Brukernavnet kan bare ha bokstavene a–z, tall og understrek.',
  PASSWORD_TOO_SHORT: `Passordet må ha minst ${PASSWORD_MIN_LENGTH} tegn.`,
  PASSWORD_TOO_LONG: `Passordet kan ha maks ${PASSWORD_MAX_LENGTH} tegn.`,
};

/** The message for a rule that was broken, next to the field it is about. */
export function reasonFailure(reason: CredentialsReason): AuthFailure {
  return {
    field: reason.startsWith('USERNAME_') ? 'username' : 'password',
    message: REASON_MESSAGES[reason],
  };
}

const CODES: Record<string, AuthFailure> = {
  USERNAME_TAKEN: { field: 'username', message: 'Brukernavnet er opptatt. Prøv et annet.' },
  INVALID_CREDENTIALS: { message: 'Feil brukernavn eller passord.' },
  TOO_MANY_ATTEMPTS: { message: 'For mange forsøk. Vent litt og prøv igjen.' },
  UNAUTHENTICATED: { message: 'Du må være logget inn for å gjøre dette.' },
  DEMO_USER_MISSING: { message: 'Demobrukeren er ikke satt opp på denne serveren ennå.' },
};

const isReason = (value: unknown): value is CredentialsReason =>
  typeof value === 'string' && Object.hasOwn(REASON_MESSAGES, value);

/**
 * Turns an error from the API into Norwegian text for the user.
 * The backend only sends codes, so nothing it writes is shown as it is.
 */
export function describeAuthError(error: unknown): AuthFailure {
  if (CombinedGraphQLErrors.is(error)) {
    for (const graphQLError of error.errors) {
      const { code, reason } = (graphQLError.extensions ?? {}) as {
        code?: unknown;
        reason?: unknown;
      };

      if (isReason(reason)) return reasonFailure(reason);
      if (typeof code === 'string' && Object.hasOwn(CODES, code)) return CODES[code];
    }
  }

  // Offline, server down, and the like: the same text as everywhere else in the app.
  return { message: ERROR_DETAILS[classifyError(error)] };
}

/** Only the text, for errors that belong to no field (such as a failed logout). */
export function authErrorMessage(error: unknown): string {
  return describeAuthError(error).message;
}
