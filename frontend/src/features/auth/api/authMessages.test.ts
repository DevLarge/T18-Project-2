import { describe, expect, it } from 'vitest';
import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { authErrorMessage } from './authMessages';

function graphQLError(extensions: Record<string, string>) {
  return new CombinedGraphQLErrors({ errors: [{ message: 'Fra serveren', extensions }] });
}

describe('authErrorMessage', () => {
  it('uses the reason before the code', () => {
    expect(
      authErrorMessage(graphQLError({ code: 'BAD_USER_INPUT', reason: 'USERNAME_TOO_SHORT' })),
    ).toBe('Brukernavnet må ha minst 3 tegn.');
  });

  it('has its own text for each auth code', () => {
    expect(authErrorMessage(graphQLError({ code: 'INVALID_CREDENTIALS' }))).toBe(
      'Feil brukernavn eller passord.',
    );
    expect(authErrorMessage(graphQLError({ code: 'TOO_MANY_ATTEMPTS' }))).toContain('Vent litt');
  });

  it('says the server is at fault for an unknown GraphQL error', () => {
    expect(authErrorMessage(graphQLError({ code: 'INTERNAL_SERVER_ERROR' }))).toContain(
      'Feilen er hos oss',
    );
  });

  it('tells a lost connection from a server that is down', () => {
    expect(authErrorMessage(new TypeError('Failed to fetch'))).toContain(
      'Vi fikk ikke kontakt med serveren',
    );
    const down = new ServerError('Bad Gateway', {
      response: new Response('', { status: 502 }),
      bodyText: '',
    });
    expect(authErrorMessage(down)).toContain('Feilen er hos oss');
  });
});
