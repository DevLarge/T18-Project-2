import { describe, expect, it } from 'vitest';
import { createSessionToken, hashSessionToken, isSessionToken } from './session-token';

describe('session tokens', () => {
    it('creates tokens that pass the format check', () => {
        const token = createSessionToken();
        expect(token).toHaveLength(43);
        expect(isSessionToken(token)).toBe(true);
    });

    it('never creates the same token twice', () => {
        const tokens = new Set(Array.from({ length: 1000 }, createSessionToken));
        expect(tokens.size).toBe(1000);
    });

    it('rejects values that cannot be tokens', () => {
        for (const value of [undefined, null, '', 'abc', 'a'.repeat(44), `${'a'.repeat(42)}=`, 123]) {
            expect(isSessionToken(value)).toBe(false);
        }
    });

    it('hashes to 32 bytes, the same way every time', () => {
        const token = createSessionToken();
        expect(hashSessionToken(token)).toHaveLength(32);
        expect(hashSessionToken(token).equals(hashSessionToken(token))).toBe(true);
        expect(hashSessionToken(token).equals(hashSessionToken(createSessionToken()))).toBe(false);
    });
});
