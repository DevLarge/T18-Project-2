import { describe, expect, it } from 'vitest';
import { CombinedGraphQLErrors, ServerError, ServerParseError } from '@apollo/client/errors';
import { classifyError, isRetryable } from './errors';

function graphQLError(code?: string) {
  return new CombinedGraphQLErrors({
    errors: [{ message: 'Fra serveren', extensions: code ? { code } : undefined }],
  });
}

function serverError(status: number) {
  return new ServerError('Feil status', {
    response: new Response('', { status }),
    bodyText: '',
  });
}

describe('classifyError', () => {
  it('says offline when the browser has no connection, whatever the error is', () => {
    expect(classifyError(serverError(503), false)).toBe('offline');
    expect(classifyError(new TypeError('Failed to fetch'), false)).toBe('offline');
  });

  it('treats a request that never got an answer as a network problem', () => {
    expect(classifyError(new TypeError('Failed to fetch'), true)).toBe('network');
    expect(classifyError(new TypeError('Load failed'), true)).toBe('network');
    expect(
      classifyError(new TypeError('NetworkError when attempting to fetch resource.'), true),
    ).toBe('network');
  });

  it('treats a page whose code could not be loaded as a network problem', () => {
    const chrome = 'Failed to fetch dynamically imported module: /project2/assets/SearchPage.js';
    expect(classifyError(new TypeError(chrome), true)).toBe('network');
    expect(classifyError(new TypeError('Importing a module script failed.'), true)).toBe('network');
  });

  it('does not blame the network for a bug in our own code', () => {
    const bug = new TypeError("Cannot read properties of undefined (reading 'name')");
    expect(classifyError(bug, true)).toBe('unknown');
  });

  it('sorts HTTP status codes from the server', () => {
    expect(classifyError(serverError(503), true)).toBe('server');
    expect(classifyError(serverError(500), true)).toBe('server');
    expect(classifyError(serverError(429), true)).toBe('rateLimited');
    expect(classifyError(serverError(401), true)).toBe('unauthenticated');
    expect(classifyError(serverError(404), true)).toBe('network');
    expect(classifyError(serverError(418), true)).toBe('unknown');
  });

  it('treats a reply that is not JSON as a server problem', () => {
    const parseError = new ServerParseError(new SyntaxError('Unexpected token <'), {
      response: new Response('<html>', { status: 200 }),
      bodyText: '<html>',
    });
    expect(classifyError(parseError, true)).toBe('server');
  });

  it('uses the code the backend sends with a GraphQL error', () => {
    expect(classifyError(graphQLError('TOO_MANY_ATTEMPTS'), true)).toBe('rateLimited');
    expect(classifyError(graphQLError('UNAUTHENTICATED'), true)).toBe('unauthenticated');
    expect(classifyError(graphQLError('NOT_FOUND'), true)).toBe('notFound');
    expect(classifyError(graphQLError('BAD_USER_INPUT'), true)).toBe('badInput');
    expect(classifyError(graphQLError('INTERNAL_SERVER_ERROR'), true)).toBe('server');
  });

  it('treats a GraphQL error without a known code as a server problem', () => {
    expect(classifyError(graphQLError(), true)).toBe('server');
    expect(classifyError(graphQLError('SOMETHING_NEW'), true)).toBe('server');
  });

  it('falls back to unknown for anything else', () => {
    expect(classifyError(new Error('Nede'), true)).toBe('unknown');
    expect(classifyError('a string', true)).toBe('unknown');
    expect(classifyError(undefined, true)).toBe('unknown');
  });
});

describe('isRetryable', () => {
  it('offers a retry only where trying again can help', () => {
    expect(isRetryable('offline')).toBe(true);
    expect(isRetryable('server')).toBe(true);
    expect(isRetryable('rateLimited')).toBe(true);
    expect(isRetryable('notFound')).toBe(false);
    expect(isRetryable('badInput')).toBe(false);
    expect(isRetryable('unauthenticated')).toBe(false);
  });
});
