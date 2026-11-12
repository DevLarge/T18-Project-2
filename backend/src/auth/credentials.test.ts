import { describe, expect, it } from 'vitest';
import {
    normalizeUsername,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    USERNAME_MAX_LENGTH,
    validateCredentials,
} from './credentials';

const PASSWORD = 'langt-nok-passord';

/** The `reason` from the BAD_USER_INPUT error, so tests do not depend on the message. */
function reasonFor(username: string, password = PASSWORD): unknown {
    try {
        validateCredentials({ username, password });
    } catch (error) {
        return (error as { extensions: { reason: string } }).extensions.reason;
    }
    return undefined;
}

describe('normalizeUsername', () => {
    it('trims and lowercases', () => {
        expect(normalizeUsername('  Ola_N ')).toBe('ola_n');
    });
});

describe('validateCredentials', () => {
    it('accepts valid input and normalizes the username', () => {
        expect(validateCredentials({ username: 'Kari_99', password: PASSWORD })).toEqual({
            username: 'kari_99',
            password: PASSWORD,
        });
    });

    it('does not trim the password', () => {
        expect(validateCredentials({ username: 'kari', password: '  mellomrom  ' }).password).toBe('  mellomrom  ');
    });

    it('rejects usernames that are too short or too long', () => {
        expect(reasonFor('ab')).toBe('USERNAME_TOO_SHORT');
        expect(reasonFor('a'.repeat(USERNAME_MAX_LENGTH + 1))).toBe('USERNAME_TOO_LONG');
        expect(reasonFor('a'.repeat(USERNAME_MAX_LENGTH))).toBeUndefined();
    });

    it('rejects characters outside a-z, 0-9 and _', () => {
        for (const username of ['ola nordmann', 'blåbær', 'ola-n', 'ola.n', 'ola@ntnu']) {
            expect(reasonFor(username)).toBe('USERNAME_INVALID_CHARACTERS');
        }
    });

    it('checks the password length at both ends', () => {
        expect(reasonFor('kari', 'a'.repeat(PASSWORD_MIN_LENGTH - 1))).toBe('PASSWORD_TOO_SHORT');
        expect(reasonFor('kari', 'a'.repeat(PASSWORD_MIN_LENGTH))).toBeUndefined();
        expect(reasonFor('kari', 'a'.repeat(PASSWORD_MAX_LENGTH + 1))).toBe('PASSWORD_TOO_LONG');
    });

    it('says which field is wrong, with the BAD_USER_INPUT code', () => {
        expect(() => validateCredentials({ username: 'x', password: PASSWORD })).toThrow(
            expect.objectContaining({ extensions: expect.objectContaining({ code: 'BAD_USER_INPUT', field: 'username' }) }),
        );
    });
});
