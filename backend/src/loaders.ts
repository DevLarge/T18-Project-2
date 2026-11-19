// DataLoaders collect the lookups made while one request is resolved, and run each kind as one query.
// Without them, a page of 50 wines would run one query per wine for each field (the "N+1 problem").
import DataLoader from 'dataloader';
import { pool } from './db';
import { sortLists, type WineList } from './lists/wine-lists';

// A row from the wine table, as returned by pg.
export interface WineRow {
    id: number;
    name: string;
    type: string;
    elaborate: string | null;
    grapes: string[];
    harmonize: string[];
    abv: string | null; // pg returns numeric columns as strings
    body: string | null;
    acidity: string | null;
    country_code: string | null;
    country: string | null;
    region_name: string | null;
    winery_name: string | null;
    website: string | null;
    vintages: number[];
    community_avg: string | null;
    community_count: number;
}

// A row from the review table. Exactly one of user_id and student_id is set:
// user_id for reviews written with an account, student_id for old anonymous reviews.
export interface ReviewRow {
    id: number;
    wine_id: number;
    user_id: number | null;
    student_id: number | null;
    rating: string; // pg returns numeric columns as strings
    comment: string | null;
    created_at: Date;
    updated_at: Date;
}

export interface StudentRating {
    average: number | null;
    count: number;
}

export interface RatingCount {
    rating: number;
    count: number;
}

/** New loaders for every request, so data is never cached between users or requests. */
export function createLoaders() {
    const wines = new DataLoader<number, WineRow | null>(async (ids) => {
        const result = await pool.query<WineRow>('SELECT * FROM wine WHERE id = ANY($1)', [[...ids]]);
        const byId = new Map(result.rows.map((row) => [row.id, row]));
        return ids.map((id) => byId.get(id) ?? null);
    });

    const studentRatings = new DataLoader<number, StudentRating>(async (wineIds) => {
        const result = await pool.query<{ wine_id: number; average: number; count: number }>(
            `SELECT wine_id, AVG(rating)::float AS average, COUNT(*)::int AS count
            FROM review
            WHERE wine_id = ANY($1)
            GROUP BY wine_id`,
            [[...wineIds]],
        );
        const byWine = new Map(result.rows.map((row) => [row.wine_id, row]));
        return wineIds.map((id) => {
            const row = byWine.get(id);
            return row ? { average: row.average, count: row.count } : { average: null, count: 0 };
        });
    });

    const ratingDistributions = new DataLoader<number, RatingCount[]>(async (wineIds) => {
        const result = await pool.query<{ wine_id: number; rating: number; count: number }>(
            `SELECT wine_id, rating::float AS rating, count(*)::int AS count
            FROM (
                SELECT wine_id, rating FROM community_rating WHERE wine_id = ANY($1)
                UNION ALL
                SELECT wine_id, rating FROM review WHERE wine_id = ANY($1)
            ) AS all_ratings
            GROUP BY wine_id, rating
            ORDER BY rating DESC`,
            [[...wineIds]],
        );
        return wineIds.map((id) =>
            result.rows
                .filter((row) => row.wine_id === id)
                .map(({ rating, count }) => ({ rating, count })),
        );
    });

    // One loader per page size, because "first" is part of the query.
    const reviewLoaders = new Map<number, DataLoader<number, ReviewRow[]>>();

    function reviews(first: number) {
        let loader = reviewLoaders.get(first);
        if (!loader) {
            loader = new DataLoader<number, ReviewRow[]>(async (wineIds) => {
                // row_number() numbers each wine's reviews, newest first, so we keep the first N per wine.
                const result = await pool.query<ReviewRow>(
                    `SELECT id, wine_id, user_id, student_id, rating, comment, created_at, updated_at
                    FROM (
                        SELECT *, row_number() OVER (PARTITION BY wine_id ORDER BY updated_at DESC, id DESC) AS position
                        FROM review
                        WHERE wine_id = ANY($1)
                    ) numbered
                    WHERE position <= $2
                    ORDER BY updated_at DESC, id DESC`,
                    [[...wineIds], first],
                );
                return wineIds.map((id) => result.rows.filter((row) => row.wine_id === id));
            });
            reviewLoaders.set(first, loader);
        }
        return loader;
    }

    // Only the username is read, never the password hash.
    const usernames = new DataLoader<number, string | null>(async (userIds) => {
        const result = await pool.query<{ id: number; username: string }>(
            'SELECT id, username FROM app_user WHERE id = ANY($1)',
            [[...userIds]],
        );
        const byId = new Map(result.rows.map((row) => [row.id, row.username]));
        return userIds.map((id) => byId.get(id) ?? null);
    });

    // One loader per user, because the user is part of the query. In practice there is only one:
    // the logged-in user. A page of wines then asks for their lists in one query.
    const listLoaders = new Map<number, DataLoader<number, WineList[]>>();

    function myLists(userId: number) {
        let loader = listLoaders.get(userId);
        if (!loader) {
            loader = new DataLoader<number, WineList[]>(async (wineIds) => {
                const result = await pool.query<{ wine_id: number; list: WineList }>(
                    'SELECT wine_id, list FROM user_wine WHERE user_id = $1 AND wine_id = ANY($2)',
                    [userId, [...wineIds]],
                );
                return wineIds.map((id) =>
                    sortLists(result.rows.filter((row) => row.wine_id === id).map((row) => row.list)),
                );
            });
            listLoaders.set(userId, loader);
        }
        return loader;
    }

    return { wines, studentRatings, ratingDistributions, reviews, usernames, myLists };
}

export type Loaders = ReturnType<typeof createLoaders>;