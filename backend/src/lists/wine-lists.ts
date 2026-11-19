// The wine lists and their rules, and the SQL that changes and reads them.
// The database checks what it can (see the user_wine migration); the rules that span two
// lists are here, and run in one transaction. The frontend repeats them in
// frontend/src/lib/wineLists.ts, so a button can change before the answer: change both together.
import type { PoolClient } from 'pg';
import { decodeIdCursor } from '../connection';
import { pool } from '../db';
import type { WineRow } from '../loaders';

/** The same values as the GraphQL enum WineList and the CHECK on user_wine.list. */
export const WINE_LISTS = ['FAVOURITE', 'WANT_TO_TRY', 'TRIED'] as const;
export type WineList = (typeof WINE_LISTS)[number];

/** The lists in a fixed order, so the API always answers the same way. */
export function sortLists(lists: WineList[]): WineList[] {
    return WINE_LISTS.filter((list) => lists.includes(list));
}

/**
 * Puts the wine on the list, or takes it off. Doing it twice changes nothing.
 * Rule: a wine on «Har prøvd» is taken off «Vil prøve».
 */
export async function setWineInList(
    client: PoolClient,
    { userId, wineId, list, inList }: { userId: number; wineId: number; list: WineList; inList: boolean },
): Promise<void> {
    if (!inList) {
        await client.query('DELETE FROM user_wine WHERE user_id = $1 AND wine_id = $2 AND list = $3', [
            userId,
            wineId,
            list,
        ]);
        return;
    }

    await client.query(
        `INSERT INTO user_wine (user_id, wine_id, list) VALUES ($1, $2, $3)
        ON CONFLICT ON CONSTRAINT user_wine_once DO NOTHING`,
        [userId, wineId, list],
    );
    if (list === 'TRIED') {
        await client.query(
            "DELETE FROM user_wine WHERE user_id = $1 AND wine_id = $2 AND list = 'WANT_TO_TRY'",
            [userId, wineId],
        );
    }
}

/** How many wines the top list among the favourites can hold. Same limit as the CHECK on top_position. */
export const MAX_TOP_FAVOURITES = 4;

/** Why setTopFavourites refused the new order. The resolver turns it into BAD_USER_INPUT. */
export class TopFavouritesError extends Error {}

/**
 * Replaces the user's top list with `wineIds`, in that order (position 1 first). An empty list
 * clears it. Rules: at most four wines, no wine twice, and all of them on the user's favourites.
 * Taking a wine off the favourites deletes its row, and with it its place in the top list.
 */
export async function setTopFavourites(
    client: PoolClient,
    { userId, wineIds }: { userId: number; wineIds: number[] },
): Promise<void> {
    if (wineIds.length > MAX_TOP_FAVOURITES) {
        throw new TopFavouritesError(`The top list can hold at most ${MAX_TOP_FAVOURITES} wines.`);
    }
    if (new Set(wineIds).size !== wineIds.length) {
        throw new TopFavouritesError('A wine can only be in the top list once.');
    }

    // One change of the top list at a time per user. Without the lock, two changes at the same
    // time could both pass the first UPDATE and then collide on the index user_wine_top.
    // NO KEY UPDATE does not block the foreign key checks when the user adds wines or reviews.
    await client.query('SELECT 1 FROM app_user WHERE id = $1 FOR NO KEY UPDATE', [userId]);

    // Clear first, so the new positions never collide with the old ones on the unique index.
    await client.query(
        'UPDATE user_wine SET top_position = NULL WHERE user_id = $1 AND top_position IS NOT NULL',
        [userId],
    );
    const placed = await client.query(
        `UPDATE user_wine SET top_position = top.position
        FROM unnest($2::integer[]) WITH ORDINALITY AS top(wine_id, position)
        WHERE user_wine.user_id = $1 AND user_wine.list = 'FAVOURITE' AND user_wine.wine_id = top.wine_id`,
        [userId, wineIds],
    );
    // A wine that is not a favourite (or does not exist) matched no row. Throwing rolls back the
    // transaction, so the old top list is kept.
    if (placed.rowCount !== wineIds.length) {
        throw new TopFavouritesError('Only favourites can be in the top list.');
    }
}

/** The user's top list, position 1 first. Positions can have gaps after a favourite is removed. */
export async function findTopFavourites(userId: number) {
    const { rows } = await pool.query<WineRow>(
        `SELECT wine.*
        FROM user_wine
        JOIN wine ON wine.id = user_wine.wine_id
        WHERE user_wine.user_id = $1 AND user_wine.top_position IS NOT NULL
        ORDER BY user_wine.top_position`,
        [userId],
    );
    return rows;
}

/** A row of the wine table, plus the id of its row in the list (for the cursor). */
export interface ListedWineRow extends WineRow {
    entry_id: number;
}

/** One page of a list, newest first, and how many wines the list has in all. */
export async function findListPage(
    { userId, list, first, after }: { userId: number; list: WineList; first: number; after?: string | null },
) {
    const before = decodeIdCursor(after);
    // The index user_wine_list_newest covers both queries.
    const [page, count] = await Promise.all([
        pool.query<ListedWineRow>(
            `SELECT wine.*, user_wine.id AS entry_id
            FROM user_wine
            JOIN wine ON wine.id = user_wine.wine_id
            WHERE user_wine.user_id = $1 AND user_wine.list = $2
                AND ($3::integer IS NULL OR user_wine.id < $3)
            ORDER BY user_wine.id DESC
            LIMIT $4`,
            [userId, list, before, first + 1],
        ),
        pool.query<{ total: number }>(
            'SELECT count(*)::int AS total FROM user_wine WHERE user_id = $1 AND list = $2',
            [userId, list],
        ),
    ]);
    return { rows: page.rows, totalCount: count.rows[0].total };
}
