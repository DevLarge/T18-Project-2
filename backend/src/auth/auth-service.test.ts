import { describe, expect, it } from 'vitest';
import { createMemoryUserStore } from '../test/memory-user-store';
import { createAuthService, type AuthServiceOptions } from './auth-service';
import { DEMO_USERNAME } from './config';
import { createAttemptLimiter } from './rate-limit';
import { hashSessionToken } from './session-token';

const FAST = { N: 1024, r: 8, p: 1 };
const CREDENTIALS = { username: 'Kari', password: 'langt-nok-passord' };

function setup(options: AuthServiceOptions = {}) {
  let time = new Date('2026-11-12T12:00:00Z');
  const now = () => time;
  const memory = createMemoryUserStore(now);
  const service = createAuthService(memory.store, { scryptParams: FAST, now, ...options });
  return {
    ...memory,
    service,
    now,
    advanceDays: (days: number) => (time = new Date(time.getTime() + days * 86_400_000)),
  };
}

/** The error code, so tests do not depend on the developer message. */
async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return (error as { extensions?: { code?: string } }).extensions?.code;
  }
  return undefined;
}

describe('register', () => {
  it('creates a user with a generated id and a lowercase username', async () => {
    const { service } = setup();
    const { user } = await service.register(CREDENTIALS);
    expect(user).toMatchObject({ id: expect.any(Number), username: 'kari' });
  });

  it('stores a hash, never the password', async () => {
    const { service, users } = setup();
    await service.register(CREDENTIALS);
    expect(users[0].passwordHash).toMatch(/^scrypt\$/);
    expect(users[0].passwordHash).not.toContain(CREDENTIALS.password);
  });

  it('does not return the password hash', async () => {
    const { service } = setup();
    const { user } = await service.register(CREDENTIALS);
    expect(Object.keys(user).sort()).toEqual(['createdAt', 'id', 'username']);
  });

  it('logs the user in, and only the token hash is stored', async () => {
    const { service, sessions } = setup();
    const { user, session } = await service.register(CREDENTIALS);
    expect(await service.userForToken(session.token)).toEqual(user);
    expect([...sessions.keys()]).toEqual([hashSessionToken(session.token).toString('hex')]);
  });

  it('rejects a taken username, also with other casing', async () => {
    const { service } = setup();
    await service.register(CREDENTIALS);
    expect(await codeOf(service.register({ ...CREDENTIALS, username: 'KARI' }))).toBe(
      'USERNAME_TAKEN',
    );
  });

  it('validates the input before anything is stored', async () => {
    const { service, users } = setup();
    expect(await codeOf(service.register({ username: 'k', password: 'kort' }))).toBe(
      'BAD_USER_INPUT',
    );
    expect(users).toHaveLength(0);
  });
});

describe('login', () => {
  it('logs in with the right password, ignoring the casing of the username', async () => {
    const { service } = setup();
    const registered = await service.register(CREDENTIALS);
    const { user } = await service.login({ ...CREDENTIALS, username: ' KARI ' });
    expect(user).toEqual(registered.user);
  });

  it('gives the same error for a wrong password and an unknown username', async () => {
    const { service } = setup();
    await service.register(CREDENTIALS);
    expect(await codeOf(service.login({ ...CREDENTIALS, password: 'feil-passord' }))).toBe(
      'INVALID_CREDENTIALS',
    );
    expect(await codeOf(service.login({ ...CREDENTIALS, username: 'finnes_ikke' }))).toBe(
      'INVALID_CREDENTIALS',
    );
  });

  it('rejects a password that is too long without hashing it', async () => {
    const { service } = setup();
    await service.register(CREDENTIALS);
    expect(await codeOf(service.login({ ...CREDENTIALS, password: 'a'.repeat(10_000) }))).toBe(
      'INVALID_CREDENTIALS',
    );
  });

  it('gives each login its own session', async () => {
    const { service } = setup();
    await service.register(CREDENTIALS);
    const first = await service.login(CREDENTIALS);
    const second = await service.login(CREDENTIALS);
    expect(first.session.token).not.toBe(second.session.token);
  });

  it('pauses a username after too many failures, and the right password is also refused', async () => {
    const loginLimiter = createAttemptLimiter({ maxAttempts: 2, windowMs: 60_000 });
    const { service } = setup({ loginLimiter });
    await service.register(CREDENTIALS);
    await codeOf(service.login({ ...CREDENTIALS, password: 'feil-1-passord' }));
    await codeOf(service.login({ ...CREDENTIALS, password: 'feil-2-passord' }));
    expect(await codeOf(service.login(CREDENTIALS))).toBe('TOO_MANY_ATTEMPTS');
  });

  it('removes expired sessions', async () => {
    const { service, sessions, advanceDays } = setup({ sessionDays: 1 });
    await service.register(CREDENTIALS);
    advanceDays(2);
    await service.login(CREDENTIALS);
    expect(sessions.size).toBe(1);
  });
});

describe('sessions', () => {
  it('stop working after logout', async () => {
    const { service } = setup();
    const { session } = await service.register(CREDENTIALS);
    await service.logout(session.token);
    expect(await service.userForToken(session.token)).toBeNull();
  });

  it('expire after the configured number of days', async () => {
    const { service, advanceDays } = setup({ sessionDays: 30 });
    const { session } = await service.register(CREDENTIALS);
    advanceDays(29);
    expect(await service.userForToken(session.token)).not.toBeNull();
    advanceDays(2);
    expect(await service.userForToken(session.token)).toBeNull();
  });

  it('ignore missing and malformed tokens', async () => {
    const { service } = setup();
    expect(await service.userForToken(undefined)).toBeNull();
    expect(await service.userForToken('not-a-token')).toBeNull();
    await expect(service.logout('not-a-token')).resolves.toBeUndefined();
  });
});

describe('demo user', () => {
  const DEMO = { username: DEMO_USERNAME, password: 'kork-og-krone' };
  const pausedAfterTwo = () => createAttemptLimiter({ maxAttempts: 2, windowMs: 60_000 });

  it('loginAsDemo logs in as the demo user without a password', async () => {
    const { service } = setup();
    const registered = await service.register(DEMO);
    const { user, session } = await service.loginAsDemo();
    expect(user).toEqual(registered.user);
    expect(await service.userForToken(session.token)).toEqual(user);
  });

  it('loginAsDemo gives DEMO_USER_MISSING when the demo user has not been created', async () => {
    const { service, sessions } = setup();
    expect(await codeOf(service.loginAsDemo())).toBe('DEMO_USER_MISSING');
    expect(sessions.size).toBe(0);
  });

  it('is never paused: wrong passwords cannot lock the graders out', async () => {
    const { service } = setup({ loginLimiter: pausedAfterTwo() });
    await service.register(DEMO);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(await codeOf(service.login({ ...DEMO, password: 'feil-passord' }))).toBe(
        'INVALID_CREDENTIALS',
      );
    }
    expect((await service.login(DEMO)).user.username).toBe(DEMO_USERNAME);
    expect((await service.loginAsDemo()).user.username).toBe(DEMO_USERNAME);
  });

  it('still needs the right password in the login form', async () => {
    const { service } = setup();
    await service.register(DEMO);
    expect(await codeOf(service.login({ ...DEMO, password: 'feil-passord' }))).toBe(
      'INVALID_CREDENTIALS',
    );
  });

  it('is never paused with other casing and spaces either, as usernames are normalized', async () => {
    const { service } = setup({ loginLimiter: pausedAfterTwo() });
    await service.register(DEMO);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(await codeOf(service.login({ username: ' Demo ', password: 'feil-passord' }))).toBe(
        'INVALID_CREDENTIALS',
      );
    }
    expect((await service.login({ ...DEMO, username: 'DEMO' })).user.username).toBe(DEMO_USERNAME);
  });

  it('gets short sessions, with the button and with the password', async () => {
    const { service, advanceDays } = setup({ demoSessionHours: 24, sessionDays: 30 });
    await service.register(DEMO);
    const button = await service.loginAsDemo();
    const form = await service.login(DEMO);
    advanceDays(0.9);
    expect(await service.userForToken(button.session.token)).not.toBeNull();
    expect(await service.userForToken(form.session.token)).not.toBeNull();
    advanceDays(0.2);
    expect(await service.userForToken(button.session.token)).toBeNull();
    expect(await service.userForToken(form.session.token)).toBeNull();
  });

  it('keeps at most demoMaxSessions demo sessions, the newest ones', async () => {
    const { service, sessions, advanceDays } = setup({ demoMaxSessions: 3 });
    await service.register(DEMO);
    const tokens: string[] = [];
    for (let click = 0; click < 5; click++) {
      tokens.push((await service.loginAsDemo()).session.token);
      advanceDays(0.01); // A little later each time, so «newest» is well defined.
    }
    expect(sessions.size).toBe(3);
    const stillLoggedIn = await Promise.all(tokens.map((token) => service.userForToken(token)));
    expect(stillLoggedIn.map(Boolean)).toEqual([false, false, true, true, true]);
  });

  it('keeps a new demo session even when older ones expire later', async () => {
    // Demo sessions made before they were shortened to 24 hours still last 30 days.
    const before = setup({ demoSessionHours: 24 * 30 });
    await before.service.register(DEMO);
    await before.service.loginAsDemo();
    await before.service.loginAsDemo();
    const after = createAuthService(before.store, {
      scryptParams: FAST,
      now: before.now,
      demoSessionHours: 24,
      demoMaxSessions: 2,
    });

    const { session } = await after.loginAsDemo();

    expect(await after.userForToken(session.token)).not.toBeNull();
    expect(before.sessions.size).toBe(2);
  });

  it('the cap on demo sessions never touches other users', async () => {
    const { service } = setup({ demoMaxSessions: 1 });
    await service.register(DEMO);
    const { session } = await service.register(CREDENTIALS);
    for (let click = 0; click < 3; click++) await service.loginAsDemo();
    expect(await service.userForToken(session.token)).not.toBeNull();
  });

  it('loginAsDemo removes expired sessions', async () => {
    const { service, sessions, advanceDays } = setup({ demoSessionHours: 1 });
    await service.register(DEMO);
    for (let click = 0; click < 3; click++) await service.loginAsDemo();
    advanceDays(1);
    await service.loginAsDemo();
    expect(sessions.size).toBe(1);
  });
});
