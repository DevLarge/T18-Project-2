// Reading and writing the session cookie. Small enough that we do not need cookie-parser.
import type { CookieOptions, Response } from 'express';
import { SESSION_COOKIE } from './config';

/** Parses a Cookie header. Values that cannot be decoded are skipped. */
export function parseCookies(header: string | undefined): Map<string, string> {
    const cookies = new Map<string, string>();
    if (!header) return cookies;

    for (const part of header.split(';')) {
        const separator = part.indexOf('=');
        if (separator === -1) continue;
        const name = part.slice(0, separator).trim();
        const value = part.slice(separator + 1).trim();
        if (!name || cookies.has(name)) continue; // The first value wins, as in browsers.
        try {
            cookies.set(name, decodeURIComponent(value));
        } catch {
            // Malformed percent-encoding: ignore this cookie.
        }
    }
    return cookies;
}

/** The options for the session cookie. httpOnly keeps it away from JavaScript, so XSS cannot steal it. */
export function sessionCookieOptions(secure: boolean): CookieOptions {
    return { httpOnly: true, sameSite: 'lax', secure, path: '/' };
}

/** What the auth code needs from the response. Lets tests use a fake instead of Express. */
export interface CookieJar {
    setSession(token: string, expiresAt: Date): void;
    clearSession(): void;
}

export function createCookieJar(res: Response, secure: boolean): CookieJar {
    const options = sessionCookieOptions(secure);
    return {
        setSession: (token, expiresAt) => res.cookie(SESSION_COOKIE, token, { ...options, expires: expiresAt }),
        clearSession: () => res.clearCookie(SESSION_COOKIE, options),
    };
}
