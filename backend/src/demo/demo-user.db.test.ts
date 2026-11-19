// The demo user against the test database. Skipped unless TEST_DATABASE_URL is set.
import { afterAll, describe, expect, it } from 'vitest';
import { verifyPassword } from '../auth/password';
import { pool, withTransaction } from '../db';
import { createTestApi } from '../test/graphql-test-api';
import { DEMO_PASSWORD, DEMO_USERNAME, DEMO_WINE_COUNT, seedDemoUser } from './demo-user';

const url = process.env.TEST_DATABASE_URL;

const FAST_SCRYPT = { N: 1024, r: 8, p: 1 };

describe.skipIf(!url)('demo user (PostgreSQL)', () => {
    const api = createTestApi({ firstId: 700_000_000 });
    afterAll(async () => {
        await pool.query('DELETE FROM app_user WHERE username = $1', [DEMO_USERNAME]);
        await api.close();
    });

    /** What the demo user has, read straight from the database. */
    async function stateOf(userId: number) {
        const lists = await pool.query<{ list: string; wine_id: number; top_position: number | null }>(
            'SELECT list, wine_id, top_position FROM user_wine WHERE user_id = $1',
            [userId],
        );
        const reviews = await pool.query<{ wine_id: number }>('SELECT wine_id FROM review WHERE user_id = $1', [
            userId,
        ]);
        const on = (list: string) => lists.rows.filter((row) => row.list === list).map((row) => row.wine_id);
        const top = lists.rows
            .filter((row) => row.top_position !== null)
            .sort((a, b) => (a.top_position ?? 0) - (b.top_position ?? 0))
            .map((row) => row.wine_id);
        return {
            favourites: on('FAVOURITE').sort((a, b) => a - b),
            wantToTry: on('WANT_TO_TRY').sort((a, b) => a - b),
            tried: on('TRIED').sort((a, b) => a - b),
            top,
            reviewed: reviews.rows.map((row) => row.wine_id).sort((a, b) => a - b),
        };
    }

    it('creates a user with the documented password, lists that follow the rules, and reviews', async () => {
        const wineIds = (await api.createWines(DEMO_WINE_COUNT)).map(Number);

        const { userId } = await withTransaction((client) =>
            seedDemoUser(client, { wineIds, scryptParams: FAST_SCRYPT }),
        );

        const user = await pool.query<{ password_hash: string }>('SELECT password_hash FROM app_user WHERE id = $1', [
            userId,
        ]);
        expect(await verifyPassword(DEMO_PASSWORD, user.rows[0].password_hash)).toBe(true);

        const state = await stateOf(userId);
        expect(state.favourites).toHaveLength(6);
        expect(state.wantToTry).toHaveLength(5);
        expect(state.top).toHaveLength(4);
        expect(state.reviewed).toHaveLength(5);
        // The rules: the top 4 are favourites, reviewed wines are tried, and tried wines are not on «Vil prøve».
        expect(state.favourites).toEqual(expect.arrayContaining(state.top));
        expect(state.tried).toEqual(expect.arrayContaining(state.reviewed));
        expect(state.wantToTry.filter((wine) => state.tried.includes(wine))).toEqual([]);

        // The reviews count in the wines' averages.
        const stats = await pool.query<{ community_count: number }>(
            'SELECT community_count FROM wine WHERE id = ANY($1)',
            [state.reviewed],
        );
        expect(stats.rows.map((row) => row.community_count)).toEqual([1, 1, 1, 1, 1]);
    });

    it('resets the same user to the same state when it is run again, also with other wines', async () => {
        const firstWines = (await api.createWines(DEMO_WINE_COUNT)).map(Number);
        const secondWines = (await api.createWines(DEMO_WINE_COUNT)).map(Number);
        const seed = (wineIds: number[]) =>
            withTransaction((client) => seedDemoUser(client, { wineIds, scryptParams: FAST_SCRYPT }));

        const first = await seed(firstWines);
        const before = await stateOf(first.userId);
        expect((await seed(firstWines)).userId).toBe(first.userId);
        expect(await stateOf(first.userId)).toEqual(before);

        // With other wines (a new import), nothing is left of the old ones, and their averages are updated.
        await seed(secondWines);
        const after = await stateOf(first.userId);
        const listed = [...after.favourites, ...after.wantToTry, ...after.tried];
        expect(listed.filter((wine) => !secondWines.includes(wine))).toEqual([]);
        const old = await pool.query<{ community_count: number }>(
            'SELECT community_count FROM wine WHERE id = ANY($1)',
            [before.reviewed],
        );
        expect(old.rows.map((row) => row.community_count)).toEqual([0, 0, 0, 0, 0]);
    });

    it('refuses too few wines or the same wine twice, and changes nothing', async () => {
        const wineIds = (await api.createWines(DEMO_WINE_COUNT - 1)).map(Number);
        await expect(
            withTransaction((client) => seedDemoUser(client, { wineIds, scryptParams: FAST_SCRYPT })),
        ).rejects.toThrow(`needs ${DEMO_WINE_COUNT} different wines`);
        await expect(
            withTransaction((client) =>
                seedDemoUser(client, { wineIds: [...wineIds, wineIds[0]], scryptParams: FAST_SCRYPT }),
            ),
        ).rejects.toThrow(`needs ${DEMO_WINE_COUNT} different wines`);
    });
});
