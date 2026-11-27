import { describe, expect, it } from 'vitest';
import { DEFAULT_SCRYPT_PARAMS, hashPassword, verifyPassword } from './password';

// Cheap parameters keep the tests fast. One test uses the real defaults.
const FAST = { N: 1024, r: 8, p: 1 };

describe('hashPassword', () => {
  it('stores the parameters, salt and hash, never the password', async () => {
    const stored = await hashPassword('hemmelig-passord', FAST);
    expect(stored).toMatch(/^scrypt\$1024\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(stored).not.toContain('hemmelig-passord');
  });

  it('gives a different hash for the same password, because the salt is random', async () => {
    expect(await hashPassword('samme-passord', FAST)).not.toBe(
      await hashPassword('samme-passord', FAST),
    );
  });

  it('works with the default parameters', async () => {
    const stored = await hashPassword('standard-passord');
    expect(stored.startsWith(`scrypt$${DEFAULT_SCRYPT_PARAMS.N}$`)).toBe(true);
    expect(await verifyPassword('standard-passord', stored)).toBe(true);
  });
});

describe('verifyPassword', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const stored = await hashPassword('riktig passord', FAST);
    expect(await verifyPassword('riktig passord', stored)).toBe(true);
    expect(await verifyPassword('feil passord', stored)).toBe(false);
    expect(await verifyPassword('riktig passord ', stored)).toBe(false);
  });

  it('handles passwords with æ, ø, å and emoji', async () => {
    const stored = await hashPassword('blåbærsyltetøy 🍷', FAST);
    expect(await verifyPassword('blåbærsyltetøy 🍷', stored)).toBe(true);
  });

  it('returns false for malformed hashes instead of throwing', async () => {
    for (const stored of [
      '',
      'plaintext',
      'bcrypt$1$2$3$a$b',
      'scrypt$x$8$1$c2FsdA==$aGFzaA==',
      'scrypt$1000$8$1$c2FsdA==$aGFzaA==',
    ]) {
      expect(await verifyPassword('passord', stored)).toBe(false);
    }
  });
});

describe('password edge cases', () => {
  it('rejects parameters scrypt cannot use, instead of storing a hash', async () => {
    await expect(hashPassword('passord', { N: 1000, r: 8, p: 1 })).rejects.toThrow();
  });

  it('returns false for a hash with an empty salt or an empty key', async () => {
    expect(await verifyPassword('passord', 'scrypt$1024$8$1$$aGFzaA==')).toBe(false);
    expect(await verifyPassword('passord', 'scrypt$1024$8$1$c2FsdA==$')).toBe(false);
  });
});
