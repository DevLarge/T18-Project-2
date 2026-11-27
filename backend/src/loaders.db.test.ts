// The DataLoaders against the test database: what they answer for ids that are not there.
// Skipped unless TEST_DATABASE_URL is set. See "Database tests" in docs/api.md.
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from './db';
import { createLoaders } from './loaders';
import { createTestApi } from './test/graphql-test-api';

const url = process.env.TEST_DATABASE_URL;

/** Above every id the tests or the data use, and still a PostgreSQL integer. */
const MISSING_ID = 2_000_000_000;

describe.skipIf(!url)('createLoaders (PostgreSQL)', () => {
  const api = createTestApi({ firstId: 500_000_000 });
  afterAll(() => api.close());

  it('gives null for a wine that does not exist, in the order the ids were asked for', async () => {
    const [id] = (await api.createWines(1)).map(Number);
    const [missing, found] = await Promise.all([
      createLoaders().wines.load(MISSING_ID),
      createLoaders().wines.load(id),
    ]);
    expect(missing).toBeNull();
    expect(found?.id).toBe(id);

    const both = await createLoaders().wines.loadMany([MISSING_ID, id]);
    expect(both).toEqual([null, found]);
  });

  it('gives each user id its username, and null for a user that does not exist', async () => {
    const { username } = await api.createBrowser('loader');
    const { rows } = await pool.query<{ id: number }>(
      'SELECT id FROM app_user WHERE username = $1',
      [username],
    );
    const { usernames } = createLoaders();

    expect(await usernames.loadMany([MISSING_ID, rows[0].id])).toEqual([null, username]);
  });

  it('keeps one list loader per user, so the lists of two users never mix', async () => {
    const [id] = (await api.createWines(1)).map(Number);
    const { username } = await api.createBrowser('lister');
    const { rows } = await pool.query<{ id: number }>(
      'SELECT id FROM app_user WHERE username = $1',
      [username],
    );
    const userId = rows[0].id;
    await pool.query(
      `INSERT INTO user_wine (user_id, wine_id, list)
            VALUES ($1, $2, 'TRIED'), ($1, $2, 'FAVOURITE')`,
      [userId, id],
    );
    const loaders = createLoaders();

    expect(loaders.myLists(userId)).toBe(loaders.myLists(userId));
    expect(await loaders.myLists(userId).load(id)).toEqual(['FAVOURITE', 'TRIED']);
    expect(await loaders.myLists(MISSING_ID).load(id)).toEqual([]);
  });

  it('keeps one review loader per page size', () => {
    const loaders = createLoaders();
    expect(loaders.reviews(5)).toBe(loaders.reviews(5));
    expect(loaders.reviews(10)).not.toBe(loaders.reviews(5));
  });
});
