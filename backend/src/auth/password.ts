// Password hashing with scrypt from Node's built-in crypto module, so no extra dependency is needed.
// The stored string holds the parameters and the salt, so the parameters can be raised later:
// old hashes still verify with the parameters they were made with.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export interface ScryptParams {
    /** CPU and memory cost. Must be a power of two. */
    N: number;
    /** Block size. */
    r: number;
    /** Parallelisation. */
    p: number;
}

/** One of the scrypt settings recommended by the OWASP Password Storage Cheat Sheet (about 32 MiB). */
export const DEFAULT_SCRYPT_PARAMS: ScryptParams = { N: 2 ** 15, r: 8, p: 3 };

const SALT_BYTES = 16;
const KEY_BYTES = 32;
const PREFIX = 'scrypt';

function derive(password: string, salt: Buffer, keyLength: number, params: ScryptParams): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        // maxmem must be above 128 * N * r, or Node refuses the parameters.
        const maxmem = 256 * params.N * params.r;
        scrypt(password, salt, keyLength, { ...params, maxmem }, (error, key) =>
            error ? reject(error) : resolve(key),
        );
    });
}

/** Returns "scrypt$N$r$p$salt$hash", with salt and hash in base64. */
export async function hashPassword(password: string, params = DEFAULT_SCRYPT_PARAMS): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const key = await derive(password, salt, KEY_BYTES, params);
    return [PREFIX, params.N, params.r, params.p, salt.toString('base64'), key.toString('base64')].join('$');
}

/** Compares in constant time. A malformed stored hash gives false instead of an error. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== PREFIX) return false;

    const [N, r, p] = parts.slice(1, 4).map(Number);
    if (![N, r, p].every((value) => Number.isInteger(value) && value > 0)) return false;

    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    if (salt.length === 0 || expected.length === 0) return false;

    try {
        const actual = await derive(password, salt, expected.length, { N, r, p });
        return timingSafeEqual(actual, expected);
    } catch {
        return false; // For example N that is not a power of two.
    }
}
