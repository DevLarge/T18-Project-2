// Error paths and fallbacks of the resolvers for reviews and lists, against the test database.
// The resolvers are called directly, so the session can belong to a user the database does not
// have, as when an account is deleted right after the session was checked.
// Skipped unless TEST_DATABASE_URL is set. See "Database tests" in docs/api.md.
import { afterAll, describe, expect, it } from 'vitest';
import type { Context } from './context';
import { pool } from './db';
import { listResolvers } from './lists/resolvers';
import { createLoaders } from './loaders';
import { resolvers } from './resolvers';
import { createTestApi } from './test/graphql-test-api';

const url = process.env.TEST_DATABASE_URL;

/** Above every id the tests or the data use, and still a PostgreSQL integer. */
const MISSING_ID = 2_000_000_000;
/** Too large for a PostgreSQL integer, so the database fails for another reason than a missing row. */
const TOO_LARGE_ID = 3_000_000_000;
/** PostgreSQL: numeric_value_out_of_range. */
const OUT_OF_RANGE = { code: '22003' };

function contextFor(userId: number): Context {
  const user = { id: userId, username: 't_gone', createdAt: new Date() };
  return {
    loaders: createLoaders(),
    auth: { requireUser: async () => user } as unknown as Context['auth'],
  };
}

describe.skipIf(!url)('resolver errors and fallbacks (PostgreSQL)', () => {
  const api = createTestApi({ firstId: 550_000_000 });
  afterAll(() => api.close());

  const rowsFor = async (table: 'review' | 'user_wine', wineId: string) =>
    (await pool.query(`SELECT 1 FROM ${table} WHERE wine_id = $1`, [Number(wineId)])).rowCount;

  describe('saveReview', () => {
    const save = (userId: number, wineId: string) =>
      resolvers.Mutation.saveReview(
        undefined,
        { input: { wineId, rating: 4 } },
        contextFor(userId),
      );

    it('answers BAD_USER_INPUT for a wine that does not exist', async () => {
      const { username } = await api.createBrowser('reviewer');
      const { rows } = await pool.query<{ id: number }>(
        'SELECT id FROM app_user WHERE username = $1',
        [username],
      );
      await expect(save(rows[0].id, String(MISSING_ID))).rejects.toMatchObject({
        message: 'Wine not found.',
        extensions: { code: 'BAD_USER_INPUT' },
      });
    });

    it('answers UNAUTHENTICATED and saves nothing when the account is gone', async () => {
      const [wine] = await api.createWines(1);
      await expect(save(MISSING_ID, wine)).rejects.toMatchObject({
        extensions: { code: 'UNAUTHENTICATED' },
      });
      expect(await rowsFor('review', wine)).toBe(0);
      expect(await rowsFor('user_wine', wine)).toBe(0);
    });

    it('passes on other database errors unchanged', async () => {
      const [wine] = await api.createWines(1);
      await expect(save(TOO_LARGE_ID, wine)).rejects.toMatchObject(OUT_OF_RANGE);
    });
  });

  describe('setWineInList', () => {
    const add = (userId: number, wineId: string) =>
      listResolvers.Mutation.setWineInList(
        undefined,
        { wineId, list: 'FAVOURITE', inList: true },
        contextFor(userId),
      );

    it('answers UNAUTHENTICATED and saves nothing when the account is gone', async () => {
      const [wine] = await api.createWines(1);
      await expect(add(MISSING_ID, wine)).rejects.toMatchObject({
        extensions: { code: 'UNAUTHENTICATED' },
      });
      expect(await rowsFor('user_wine', wine)).toBe(0);
    });

    it('passes on other database errors unchanged', async () => {
      const [wine] = await api.createWines(1);
      await expect(add(TOO_LARGE_ID, wine)).rejects.toMatchObject(OUT_OF_RANGE);
    });

    it('answers BAD_USER_INPUT when the wine is gone before it is read back', async () => {
      // Taking a wine off a list writes nothing for a missing wine, so only the read can tell.
      await expect(
        listResolvers.Mutation.setWineInList(
          undefined,
          { wineId: String(MISSING_ID), list: 'FAVOURITE', inList: false },
          contextFor(MISSING_ID),
        ),
      ).rejects.toMatchObject({
        message: 'Wine not found.',
        extensions: { code: 'BAD_USER_INPUT' },
      });
    });
  });

  describe('setTopFavourites', () => {
    it('passes on other database errors unchanged', async () => {
      await expect(
        listResolvers.Mutation.setTopFavourites(
          undefined,
          { wineIds: [] },
          contextFor(TOO_LARGE_ID),
        ),
      ).rejects.toMatchObject(OUT_OF_RANGE);
    });
  });

  describe('Review.wine', () => {
    it('answers NOT_FOUND, not a crash, when the wine of a review is missing', async () => {
      await expect(
        resolvers.Review.wine({ wineId: MISSING_ID }, undefined, contextFor(MISSING_ID)),
      ).rejects.toMatchObject({ extensions: { code: 'NOT_FOUND' } });
    });
  });

  describe('page size sent as null', () => {
    it('gives the five newest reviews', async () => {
      const wines = await api.createWines(6);
      const browser = await api.createBrowser('nullrev');
      for (const wineId of wines) {
        await browser.request(
          'mutation Save($input: ReviewInput!) { saveReview(input: $input) { id } }',
          { input: { wineId, rating: 4 } },
        );
      }

      const result = await browser.request('{ recentReviews(first: null) { id } }');

      expect(result.data?.recentReviews).toHaveLength(5);
    });

    it('gives 24 wines of a list, and says there are more', async () => {
      const wines = await api.createWines(25);
      const browser = await api.createBrowser('nulllist');
      for (const wineId of wines) {
        await browser.request(
          `mutation Add($wineId: ID!) {
              setWineInList(wineId: $wineId, list: FAVOURITE, inList: true) { id }
          }`,
          { wineId },
        );
      }

      const result = await browser.request(
        `{ me { wines(list: FAVOURITE, first: null) {
            totalCount edges { node { id } } pageInfo { hasNextPage }
        } } }`,
      );

      const { wines: page } = result.data?.me as {
        wines: { totalCount: number; edges: unknown[]; pageInfo: { hasNextPage: boolean } };
      };
      expect(page.totalCount).toBe(25);
      expect(page.edges).toHaveLength(24);
      expect(page.pageInfo.hasNextPage).toBe(true);
    });
  });
});
