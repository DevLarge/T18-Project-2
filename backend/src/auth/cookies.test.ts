import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE } from './config';
import { createCookieJar, parseCookies, sessionCookieOptions } from './cookies';

describe('parseCookies', () => {
  it('reads several cookies', () => {
    const cookies = parseCookies('kk_session=abc; theme=dark');
    expect(cookies.get('kk_session')).toBe('abc');
    expect(cookies.get('theme')).toBe('dark');
  });

  it('returns an empty map without a header', () => {
    expect(parseCookies(undefined).size).toBe(0);
    expect(parseCookies('').size).toBe(0);
  });

  it('decodes values and keeps "=" inside a value', () => {
    expect(parseCookies('a=b%20c; d=e=f').get('a')).toBe('b c');
    expect(parseCookies('d=e=f').get('d')).toBe('e=f');
  });

  it('keeps the first value of a repeated name', () => {
    expect(parseCookies('a=1; a=2').get('a')).toBe('1');
  });

  it('skips broken parts instead of throwing', () => {
    const cookies = parseCookies('bad; =x; broken=%E0%A4%A; ok=1');
    expect(cookies.get('ok')).toBe('1');
    expect(cookies.has('broken')).toBe(false);
  });
});

describe('sessionCookieOptions', () => {
  it('keeps the cookie away from JavaScript and other sites', () => {
    expect(sessionCookieOptions(false)).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
    });
    expect(sessionCookieOptions(true).secure).toBe(true);
  });
});

describe('createCookieJar', () => {
  function setup(secure: boolean) {
    const res = { cookie: vi.fn(), clearCookie: vi.fn() };
    return { res, jar: createCookieJar(res as unknown as Response, secure) };
  }

  it('sets the session cookie with its expiry date and the safe options', () => {
    const { res, jar } = setup(true);
    const expires = new Date('2030-01-01T00:00:00Z');
    jar.setSession('token', expires);
    expect(res.cookie).toHaveBeenCalledWith(SESSION_COOKIE, 'token', {
      ...sessionCookieOptions(true),
      expires,
    });
  });

  it('clears the cookie with the same options, so the browser removes the right one', () => {
    const { res, jar } = setup(false);
    jar.clearSession();
    expect(res.clearCookie).toHaveBeenCalledWith(SESSION_COOKIE, sessionCookieOptions(false));
  });
});
