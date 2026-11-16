import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors';

/**
 * What kind of problem an error is, from the user's point of view. Each kind gets its own
 * text and icon, so the user can tell "my network is down" from "the site has a problem".
 */
export type ErrorKind =
  | 'offline'
  | 'network'
  | 'server'
  | 'rateLimited'
  | 'unauthenticated'
  | 'notFound'
  | 'badInput'
  | 'unknown';

/** Codes the backend puts in `extensions.code`, mapped to a kind. */
const GRAPHQL_CODES: Record<string, ErrorKind> = {
  TOO_MANY_ATTEMPTS: 'rateLimited',
  UNAUTHENTICATED: 'unauthenticated',
  NOT_FOUND: 'notFound',
  BAD_USER_INPUT: 'badInput',
  GRAPHQL_VALIDATION_FAILED: 'badInput',
  INTERNAL_SERVER_ERROR: 'server',
};

/**
 * How browsers word a request that failed: «Failed to fetch» (Chrome), «NetworkError when
 * attempting to fetch resource» (Firefox), «Load failed» (Safari), and the variants for a
 * module that could not be loaded.
 */
const NETWORK_MESSAGE = /fetch|network|load failed|dynamically imported module|importing a module/i;

function fromStatusCode(status: number): ErrorKind {
  if (status === 429) return 'rateLimited';
  if (status === 401 || status === 403) return 'unauthenticated';
  // Apache answers 404 when the API is not where the app expects it, so the API is out of reach.
  if (status === 404) return 'network';
  if (status >= 500) return 'server';
  return 'unknown';
}

/**
 * Sorts an error from Apollo (or anything else that was thrown) into an `ErrorKind`.
 * `online` is passed in so the result follows the browser's connection state.
 */
export function classifyError(error: unknown, online = isOnline()): ErrorKind {
  if (!online) return 'offline';

  if (CombinedGraphQLErrors.is(error)) {
    for (const graphQLError of error.errors) {
      const code = graphQLError.extensions?.code;
      if (typeof code === 'string' && GRAPHQL_CODES[code]) return GRAPHQL_CODES[code];
    }
    return 'server';
  }

  if (ServerError.is(error)) return fromStatusCode(error.statusCode);
  // A reply that is not JSON, such as an error page from Apache in front of a stopped backend.
  if (ServerParseError.is(error)) return 'server';
  // fetch, and import() of a page's code, reject with a TypeError when the request never got
  // an answer. A bug in our own code can also throw a TypeError, so the message decides.
  if (error instanceof TypeError && NETWORK_MESSAGE.test(error.message)) return 'network';

  return 'unknown';
}

/** Text that explains a kind of error and what the user can do about it. */
export const ERROR_DETAILS: Record<ErrorKind, string> = {
  offline: 'Du er ikke koblet til internett. Sjekk tilkoblingen og prøv igjen.',
  network: 'Vi fikk ikke kontakt med serveren. Sjekk nettet og prøv igjen om litt.',
  server: 'Feilen er hos oss, ikke hos deg. Prøv igjen om litt.',
  rateLimited: 'Du har sendt mange forespørsler på kort tid. Vent litt og prøv igjen.',
  unauthenticated: 'Du må være logget inn for å gjøre dette.',
  notFound: 'Vi finner ikke det du leter etter. Lenken kan være feil eller utdatert.',
  badInput: 'Noe i forespørselen var ugyldig. Last inn siden på nytt og prøv igjen.',
  unknown: 'Noe uventet gikk galt. Prøv igjen.',
};

/** Kinds where trying the same request again right away cannot help. */
const NOT_RETRYABLE: ReadonlySet<ErrorKind> = new Set(['unauthenticated', 'notFound', 'badInput']);

export function isRetryable(kind: ErrorKind): boolean {
  return !NOT_RETRYABLE.has(kind);
}

/** The browser's own view of the connection. Assumes online where `navigator` is missing. */
export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}
