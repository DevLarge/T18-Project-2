// The demo user for the evaluation: a known username and password, with favourites, a top 4,
// the other lists and some reviews, so the profile features can be tried without typing in
// data first. The password is public (README), so the account must never hold anything private.
//
// Running it again resets the user to the same state: its lists and reviews are replaced.
import type { PoolClient } from 'pg';
import { DEMO_USERNAME } from '../auth/config';
import { DEFAULT_SCRYPT_PARAMS, hashPassword, type ScryptParams } from '../auth/password';
import { setTopFavourites, setWineInList, type WineList } from '../lists/wine-lists';
import { UPDATE_WINE_RATING_STATS } from '../rating-stats';

// The username lives in auth/config.ts, as login treats the demo user differently.
export { DEMO_USERNAME };
export const DEMO_PASSWORD = 'kork-og-krone';

/** The reviews of the demo user, by the index of the wine in the list given to seedDemoUser. */
const REVIEWS: { wine: number; rating: number; comment: string }[] = [
  { wine: 0, rating: 5, comment: 'Favoritten. Fyldig og rund, perfekt til lam.' },
  { wine: 1, rating: 4.5, comment: 'Mye smak for pengene. Kjøper igjen.' },
  { wine: 2, rating: 4, comment: 'Frisk og lett, god til fisk.' },
  { wine: 10, rating: 3, comment: 'Grei nok, men litt tynn.' },
  { wine: 11, rating: 2.5, comment: 'For søt for min smak.' },
];

/** The lists, by wine index. The reviewed wines are put on «Har prøvd» by the reviews. */
const LISTS: { list: WineList; wines: number[] }[] = [
  { list: 'FAVOURITE', wines: [0, 1, 2, 3, 4, 5] },
  { list: 'TRIED', wines: [3, 12] },
  { list: 'WANT_TO_TRY', wines: [6, 7, 8, 9, 13] },
];

/** The top 4, by wine index: chosen among the favourites, not just the first four. */
const TOP_FAVOURITES = [2, 0, 4, 1];

/** How many different wines seedDemoUser needs. */
export const DEMO_WINE_COUNT = 14;

/**
 * Creates the demo user, or resets it, with the given wines. Runs in the caller's transaction.
 * Uses the same functions as the API, so the demo data follows the same rules.
 */
export async function seedDemoUser(
  client: PoolClient,
  {
    wineIds,
    scryptParams = DEFAULT_SCRYPT_PARAMS,
  }: { wineIds: number[]; scryptParams?: ScryptParams },
): Promise<{ userId: number }> {
  if (new Set(wineIds).size !== DEMO_WINE_COUNT || wineIds.length !== DEMO_WINE_COUNT) {
    throw new Error(
      `The demo user needs ${DEMO_WINE_COUNT} different wines, got ${wineIds.length}.`,
    );
  }

  // Also resets the password, in case it was changed.
  const passwordHash = await hashPassword(DEMO_PASSWORD, scryptParams);
  const user = await client.query<{ id: number }>(
    `INSERT INTO app_user (username, password_hash) VALUES ($1, $2)
        ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash
        RETURNING id`,
    [DEMO_USERNAME, passwordHash],
  );
  const userId = user.rows[0].id;

  // Start from nothing. The wines that lose a review need their average recalculated too.
  const oldReviews = await client.query<{ wine_id: number }>(
    'DELETE FROM review WHERE user_id = $1 RETURNING wine_id',
    [userId],
  );
  await client.query('DELETE FROM user_wine WHERE user_id = $1', [userId]);

  for (const { list, wines } of LISTS) {
    for (const index of wines) {
      await setWineInList(client, { userId, wineId: wineIds[index], list, inList: true });
    }
  }
  for (const { wine, rating, comment } of REVIEWS) {
    const wineId = wineIds[wine];
    await client.query(
      'INSERT INTO review (wine_id, user_id, rating, comment) VALUES ($1, $2, $3, $4)',
      [wineId, userId, rating, comment],
    );
    // The same rule as saveReview: a reviewed wine has been tried.
    await setWineInList(client, { userId, wineId, list: 'TRIED', inList: true });
  }
  await setTopFavourites(client, {
    userId,
    wineIds: TOP_FAVOURITES.map((index) => wineIds[index]),
  });

  const reviewed = REVIEWS.map(({ wine }) => wineIds[wine]);
  const changed = new Set([...oldReviews.rows.map((row) => row.wine_id), ...reviewed]);
  for (const wineId of changed) await client.query(UPDATE_WINE_RATING_STATS, [wineId]);

  return { userId };
}
