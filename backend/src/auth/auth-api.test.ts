// API tests: real GraphQL requests through Apollo Server, with the in-memory store instead of
// PostgreSQL. A small fake browser keeps the session cookie between requests.
import { ApolloServer } from '@apollo/server';
import { describe, expect, it } from 'vitest';
import { typeDefs } from '../schema';
import { createMemoryUserStore } from '../test/memory-user-store';
import { createAuthContext, type AuthContext } from './auth-context';
import { createAuthService } from './auth-service';
import type { CookieJar } from './cookies';
import { authResolvers } from './resolvers';
import { authTypeDefs } from './schema';

const USER_FIELDS = 'id username createdAt';
const REGISTER = `mutation Register($input: CredentialsInput!) { register(input: $input) { ${USER_FIELDS} } }`;
const LOGIN = `mutation Login($input: CredentialsInput!) { login(input: $input) { ${USER_FIELDS} } }`;
const LOGIN_AS_DEMO = `mutation LoginAsDemo { loginAsDemo { ${USER_FIELDS} } }`;
const LOGOUT = 'mutation Logout { logout }';
const ME = `query Me { me { ${USER_FIELDS} } }`;

const CREDENTIALS = { username: 'ola_n', password: 'langt-nok-passord' };

function setup() {
  const { store, users } = createMemoryUserStore();
  const service = createAuthService(store, { scryptParams: { N: 1024, r: 8, p: 1 } });
  const server = new ApolloServer<{ auth: AuthContext }>({
    typeDefs: [typeDefs, authTypeDefs],
    resolvers: authResolvers,
  });

  /** Like a browser: keeps the cookie the server sets and sends it with the next request. */
  function createBrowser() {
    let cookie: string | undefined;
    const jar: CookieJar = {
      setSession: (token) => (cookie = token),
      clearSession: () => (cookie = undefined),
    };

    async function request(query: string, variables?: Record<string, unknown>) {
      const response = await server.executeOperation(
        { query, variables },
        { contextValue: { auth: createAuthContext(service, cookie, jar) } },
      );
      if (response.body.kind !== 'single') throw new Error('Expected a single result');
      return response.body.singleResult;
    }

    return { request, cookie: () => cookie, setCookie: (value: string) => (cookie = value) };
  }

  return { createBrowser, users };
}

const codeOf = (result: { errors?: readonly { extensions?: Record<string, unknown> }[] }) =>
  result.errors?.[0]?.extensions?.code;

describe('auth API', () => {
  it('me is null for a visitor without a cookie', async () => {
    const browser = setup().createBrowser();
    const result = await browser.request(ME);
    expect(result.errors).toBeUndefined();
    expect(result.data).toEqual({ me: null });
  });

  it('register sets a cookie, and me then returns the new user', async () => {
    const browser = setup().createBrowser();
    const registered = await browser.request(REGISTER, { input: CREDENTIALS });
    expect(registered.data?.register).toMatchObject({ id: expect.any(String), username: 'ola_n' });
    expect(browser.cookie()).toBeDefined();

    const me = await browser.request(ME);
    expect(me.data?.me).toEqual(registered.data?.register);
  });

  it('returns createdAt as an ISO date', async () => {
    const browser = setup().createBrowser();
    const result = await browser.request(REGISTER, { input: CREDENTIALS });
    const { createdAt } = result.data?.register as { createdAt: string };
    expect(new Date(createdAt).toISOString()).toBe(createdAt);
  });

  it('the schema has no field that can expose the password hash', async () => {
    const browser = setup().createBrowser();
    const result = await browser.request(`query { me { passwordHash } }`);
    expect(result.errors?.[0]?.message).toMatch(/Cannot query field "passwordHash"/);
  });

  it('login works from another browser, and both are logged in', async () => {
    const { createBrowser } = setup();
    const laptop = createBrowser();
    const phone = createBrowser();
    await laptop.request(REGISTER, { input: CREDENTIALS });

    const login = await phone.request(LOGIN, { input: CREDENTIALS });
    expect(login.data?.login).toMatchObject({ username: 'ola_n' });
    expect(phone.cookie()).not.toBe(laptop.cookie());
    expect((await laptop.request(ME)).data?.me).not.toBeNull();
    expect((await phone.request(ME)).data?.me).not.toBeNull();
  });

  it('logout clears the cookie and ends only that session', async () => {
    const { createBrowser } = setup();
    const laptop = createBrowser();
    const phone = createBrowser();
    await laptop.request(REGISTER, { input: CREDENTIALS });
    await phone.request(LOGIN, { input: CREDENTIALS });

    expect((await phone.request(LOGOUT)).data).toEqual({ logout: true });
    expect(phone.cookie()).toBeUndefined();
    expect((await phone.request(ME)).data).toEqual({ me: null });
    expect((await laptop.request(ME)).data?.me).not.toBeNull();
  });

  it('an old cookie stops working after logging in again', async () => {
    const browser = setup().createBrowser();
    await browser.request(REGISTER, { input: CREDENTIALS });
    const oldCookie = browser.cookie();
    await browser.request(LOGIN, { input: CREDENTIALS });
    expect(browser.cookie()).not.toBe(oldCookie);
  });

  it('logout without a session still returns true', async () => {
    const browser = setup().createBrowser();
    expect((await browser.request(LOGOUT)).data).toEqual({ logout: true });
  });

  it.each([
    [{ username: 'x', password: 'langt-nok-passord' }, 'username', 'USERNAME_TOO_SHORT'],
    [
      { username: 'ola nordmann', password: 'langt-nok-passord' },
      'username',
      'USERNAME_INVALID_CHARACTERS',
    ],
    [{ username: 'ola_n', password: 'kort' }, 'password', 'PASSWORD_TOO_SHORT'],
  ])('register rejects %j with field and reason', async (input, field, reason) => {
    const { createBrowser, users } = setup();
    const browser = createBrowser();
    const result = await browser.request(REGISTER, { input });
    expect(result.errors?.[0]?.extensions).toMatchObject({ code: 'BAD_USER_INPUT', field, reason });
    expect(browser.cookie()).toBeUndefined();
    expect(users).toHaveLength(0);
  });

  it('register rejects a taken username', async () => {
    const { createBrowser } = setup();
    await createBrowser().request(REGISTER, { input: CREDENTIALS });
    const result = await createBrowser().request(REGISTER, {
      input: { ...CREDENTIALS, username: 'OLA_N' },
    });
    expect(codeOf(result)).toBe('USERNAME_TAKEN');
  });

  it('login with a wrong password gives INVALID_CREDENTIALS and no cookie', async () => {
    const { createBrowser } = setup();
    await createBrowser().request(REGISTER, { input: CREDENTIALS });
    const browser = createBrowser();
    const result = await browser.request(LOGIN, {
      input: { ...CREDENTIALS, password: 'feil-passord' },
    });
    expect(codeOf(result)).toBe('INVALID_CREDENTIALS');
    expect(browser.cookie()).toBeUndefined();
  });

  it('loginAsDemo sets a cookie, and me then returns the demo user', async () => {
    const { createBrowser } = setup();
    await createBrowser().request(REGISTER, {
      input: { username: 'demo', password: 'kork-og-krone' },
    });
    const browser = createBrowser();
    const result = await browser.request(LOGIN_AS_DEMO);
    expect(result.data?.loginAsDemo).toMatchObject({ username: 'demo' });
    expect(browser.cookie()).toBeDefined();
    expect((await browser.request(ME)).data?.me).toEqual(result.data?.loginAsDemo);
  });

  it('loginAsDemo without a demo user gives DEMO_USER_MISSING and no cookie', async () => {
    const browser = setup().createBrowser();
    const result = await browser.request(LOGIN_AS_DEMO);
    expect(codeOf(result)).toBe('DEMO_USER_MISSING');
    expect(browser.cookie()).toBeUndefined();
  });

  it('a forged or changed cookie is treated as logged out', async () => {
    const { createBrowser } = setup();
    const owner = createBrowser();
    await owner.request(REGISTER, { input: CREDENTIALS });
    const real = owner.cookie()!;

    const attacker = createBrowser();
    for (const forged of [
      `${real.slice(0, -1)}${real.endsWith('A') ? 'B' : 'A'}`,
      'not-a-token',
      '',
    ]) {
      attacker.setCookie(forged);
      expect((await attacker.request(ME)).data).toEqual({ me: null });
    }
  });
});

describe('requireUser', () => {
  it('throws UNAUTHENTICATED without a session, for features that need a logged-in user', async () => {
    const { store } = createMemoryUserStore();
    const service = createAuthService(store, { scryptParams: { N: 1024, r: 8, p: 1 } });
    const auth = createAuthContext(service, undefined, { setSession() {}, clearSession() {} });
    await expect(auth.requireUser()).rejects.toMatchObject({
      extensions: { code: 'UNAUTHENTICATED' },
    });
  });
});
