import { describe, expect, it } from 'vitest';
import {
  normalizeUsername,
  PASSWORD_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
  validateCredentials,
} from './credentials';

const PASSWORD = 'langt-nok-passord';

describe('normalizeUsername', () => {
  it('trims and lowercases, like the API', () => {
    expect(normalizeUsername('  Kari_N ')).toBe('kari_n');
  });
});

describe('validateCredentials', () => {
  it('accepts valid input, also with capital letters in the username', () => {
    expect(validateCredentials('register', { username: 'Kari_99', password: PASSWORD })).toEqual(
      {},
    );
  });

  it('only checks that both fields are filled in when logging in', () => {
    expect(validateCredentials('login', { username: 'x', password: 'y' })).toEqual({});
    expect(validateCredentials('login', { username: '  ', password: '' })).toEqual({
      username: 'USERNAME_REQUIRED',
      password: 'PASSWORD_REQUIRED',
    });
  });

  it.each([
    ['', 'USERNAME_REQUIRED'],
    ['ab', 'USERNAME_TOO_SHORT'],
    ['a'.repeat(USERNAME_MAX_LENGTH + 1), 'USERNAME_TOO_LONG'],
    ['kari nordmann', 'USERNAME_INVALID_CHARACTERS'],
    ['blåbær', 'USERNAME_INVALID_CHARACTERS'],
  ])('rejects the username %j with %s', (username, reason) => {
    expect(validateCredentials('register', { username, password: PASSWORD }).username).toBe(reason);
  });

  it.each([
    ['', 'PASSWORD_REQUIRED'],
    ['kort', 'PASSWORD_TOO_SHORT'],
    ['a'.repeat(PASSWORD_MAX_LENGTH + 1), 'PASSWORD_TOO_LONG'],
  ])('rejects the password %j with %s', (password, reason) => {
    expect(validateCredentials('register', { username: 'kari', password }).password).toBe(reason);
  });

  it('never trims the password', () => {
    expect(validateCredentials('register', { username: 'kari', password: '  8 tegn  ' })).toEqual(
      {},
    );
  });
});
