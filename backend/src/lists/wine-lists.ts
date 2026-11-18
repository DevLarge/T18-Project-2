// The wine lists and their rules, and the SQL that changes and reads them.
// The database checks what it can (see the user_wine migration); the rules that span two
// lists are here, and run in one transaction.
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
