// Session tokens: a random value in the cookie, and only its hash in the database.
import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

// 32 bytes in base64url are 43 characters without padding.
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

/** 256 random bits. Cannot be guessed, so it is safe to use as the only proof of a login. */
export function createSessionToken(): string {
    return randomBytes(TOKEN_BYTES).toString('base64url');
}

/** Rejects cookies that cannot be a token, before the database is asked. */
export function isSessionToken(value: unknown): value is string {
    return typeof value === 'string' && TOKEN_FORMAT.test(value);
}

/** SHA-256 is enough here: the token is random and long, so it needs no salt or slow hash. */
export function hashSessionToken(token: string): Buffer {
    return createHash('sha256').update(token).digest();
}
