// Tests the SQL in user-store.ts against a real PostgreSQL database.
// Skipped unless TEST_DATABASE_URL is set, so `npm test` works without a database.
// See "Database tests" in docs/api.md for how to create and migrate the test database.
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createSessionToken, hashSessionToken } from './session-token';
import { createPgUserStore, type UserStore } from './user-store';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('createPgUserStore (PostgreSQL)', () => {
    let pool: Pool;
    let store: UserStore;
    const created: number[] = [];

    /** A unique, valid username, so the tests never clash with other data in the database. */
    const uniqueName = () => `t_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

    async function createUser() {
        const user = await store.createUser(uniqueName(), 'scrypt$1024$8$1$c2FsdA==$aGFzaA==');
        if (!user) throw new Error('Could not create test user');
        created.push(user.id);
        return user;
    }

    beforeAll(() => {
        pool = new Pool({ connectionString: url });
        store = createPgUserStore(pool);
    });

    // Removes only what these tests made. Sessions go with the user (ON DELETE CASCADE).
    afterEach(async () => {
        await pool.query('DELETE FROM app_user WHERE id = ANY($1)', [created.splice(0)]);
    });

    afterAll(() => pool.end());

    it('generates increasing ids and sets created_at', async () => {
        const first = await createUser();
        const second = await createUser();
        expect(second.id).toBeGreaterThan(first.id);
        expect(first.createdAt).toBeInstanceOf(Date);
    });

    it('returns null instead of throwing when the username is taken', async () => {
        const user = await createUser();
        expect(await store.createUser(user.username, 'hash')).toBeNull();
    });

    it('the database itself rejects usernames that break the rules', async () => {
        await expect(store.createUser('Ola Nordmann', 'hash')).rejects.toMatchObject({ code: '23514' });
    });

    it('finds a user by username', async () => {
        const user = await createUser();
        expect(await store.findUserByUsername(user.username)).toEqual(user);
        expect(await store.findUserByUsername(uniqueName())).toBeNull();
    });

    it('finds the user from a session, and not after it is deleted', async () => {
        const user = await createUser();
        const tokenHash = hashSessionToken(createSessionToken());
        await store.createSession(tokenHash, user.id, new Date(Date.now() + 60_000));
        expect(await store.findUserBySession(tokenHash)).toEqual(user);

        await store.deleteSession(tokenHash);
        expect(await store.findUserBySession(tokenHash)).toBeNull();
    });

    it('ignores and removes expired sessions', async () => {
        const user = await createUser();
        const tokenHash = hashSessionToken(createSessionToken());
        await store.createSession(tokenHash, user.id, new Date(Date.now() - 1000));
        expect(await store.findUserBySession(tokenHash)).toBeNull();
        expect(await store.deleteExpiredSessions()).toBeGreaterThanOrEqual(1);
    });
});
