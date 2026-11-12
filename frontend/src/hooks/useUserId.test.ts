import { afterEach, describe, expect, it, vi } from 'vitest';
import { createId, getUserId, USER_ID_KEY } from './useUserId';

// A version 4 UUID: the third group starts with 4, the fourth with 8, 9, a or b.
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('createId', () => {
  it('creates a version 4 UUID', () => {
    expect(createId()).toMatch(UUID_V4);
  });

  it('works without crypto.randomUUID, as on the VM over plain HTTP', () => {
    const realCrypto = globalThis.crypto;
    vi.stubGlobal('crypto', { getRandomValues: realCrypto.getRandomValues.bind(realCrypto) });

    expect(createId()).toMatch(UUID_V4);
    expect(createId()).not.toBe(createId());
  });
});

describe('getUserId', () => {
  it('creates an ID the first time and keeps it', () => {
    const id = getUserId();
    expect(id).toMatch(UUID_V4);
    expect(getUserId()).toBe(id);
    expect(window.localStorage.getItem(USER_ID_KEY)).toBe(id);
  });

  it('replaces a saved value that is not a UUID', () => {
    window.localStorage.setItem(USER_ID_KEY, 'not-an-id');
    expect(getUserId()).toMatch(UUID_V4);
  });

  it('keeps the same ID for the visit when localStorage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Private mode');
    });

    const id = getUserId();
    expect(id).toMatch(UUID_V4);
    expect(getUserId()).toBe(id);
  });
});
