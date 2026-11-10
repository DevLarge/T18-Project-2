// Resolvers: the functions that fetch data for each field in the schema.
import { GraphQLError } from 'graphql';
import { pool } from './db';
import {
    authorName,
    validateReviewInput,
    validateUserId,
    validateWineId,
    type ReviewInput,
} from './review-input';
import {
    buildFilterOptionsQueries,
    buildWinesQuery,
    encodeCursor,
    type FilterArgs,
    type WinesArgs,
} from './wine-query';

// The most reviews one query can ask for.
const MAX_REVIEWS = 50;

// A row from the wine table, as returned by pg.
interface WineRow {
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

// A row from the review table.
interface ReviewRow {
    id: number;
    wine_id: number;
    user_id: string;
    rating: number;
    comment: string | null;
    created_at: Date;
    updated_at: Date;
}

// Converts database names (snake_case) to GraphQL names (camelCase).
function toWine(row: WineRow) {
    return {
    id: String(row.id),
    name: row.name,
    type: row.type,
    elaborate: row.elaborate,
    grapes: row.grapes,
    harmonize: row.harmonize,
    abv: row.abv === null ? null : Number(row.abv),
    body: row.body,
    acidity: row.acidity,
    countryCode: row.country_code,
    country: row.country,
    regionName: row.region_name,
    wineryName: row.winery_name,
    website: row.website,
    vintages: row.vintages,
    communityRating: row.community_avg === null ? null : Number(row.community_avg),
    communityRatingCount: row.community_count,
    };
}

// The user ID is left out on purpose, so it is never sent to other users.
function toReview(row: ReviewRow) {
    return {
    id: String(row.id),
    wineId: row.wine_id,
    rating: row.rating,
    comment: row.comment,
    author: authorName(row.user_id),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    };
}

/** Keeps "first" between 1 and MAX_REVIEWS, whatever the frontend sends. */
function limitReviews(first: number | null | undefined, fallback: number): number {
    return Math.min(Math.max(first ?? fallback, 1), MAX_REVIEWS);
}

async function filterOptions(
    args: FilterArgs,
    group: keyof ReturnType<typeof buildFilterOptionsQueries>,
) {
    const { sql, params } = buildFilterOptionsQueries(args)[group];
    return (await pool.query(sql, params)).rows;
}

export const resolvers = {
    Query: {
    async wines(_parent: unknown, args: WinesArgs) {
        const query = buildWinesQuery(args);
        const [list, count] = await Promise.all([
        pool.query<WineRow>(query.listSql, query.listParams),
        pool.query<{ total: number }>(query.countSql, query.countParams),
        ]);

        const rows = list.rows.slice(0, query.first);
        const edges = rows.map((row, i) => ({
        cursor: encodeCursor(query.offset + i + 1),
        node: toWine(row),
        }));

        return {
        totalCount: count.rows[0].total,
        edges,
        pageInfo: {
            hasNextPage: list.rows.length > query.first,
            endCursor: edges.at(-1)?.cursor ?? null,
        },
        };
    },

    async wine(_parent: unknown, args: { id: string }) {
        const id = Number(args.id);
        if (!Number.isInteger(id)) return null;
        const result = await pool.query<WineRow>('SELECT * FROM wine WHERE id = $1', [id]);
        return result.rows[0] ? toWine(result.rows[0]) : null;
    },

    // The counts are in the fields below, so a query only pays for the groups it asks for.
    filterOptions(_parent: unknown, args: FilterArgs) {
        return args;
    },

    async recentReviews(_parent: unknown, args: { first?: number | null }) {
        const result = await pool.query<ReviewRow>(
        'SELECT * FROM review ORDER BY created_at DESC, id DESC LIMIT $1',
        [limitReviews(args.first, 5)],
        );
        return result.rows.map(toReview);
    },

    async myReview(_parent: unknown, args: { wineId: string; userId: string }) {
        const result = await pool.query<ReviewRow>(
        'SELECT * FROM review WHERE wine_id = $1 AND user_id = $2',
        [validateWineId(args.wineId), validateUserId(args.userId)],
        );
        return result.rows[0] ? toReview(result.rows[0]) : null;
    },
    },

    Mutation: {
    async saveReview(_parent: unknown, args: { input: ReviewInput }) {
        const review = validateReviewInput(args.input);
        try {
        // Adds the review, or updates the old one if this user has already reviewed the wine.
        const result = await pool.query<ReviewRow>(
            `INSERT INTO review (wine_id, user_id, rating, comment)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (wine_id, user_id)
            DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
            RETURNING *`,
            [review.wineId, review.userId, review.rating, review.comment],
        );
        return toReview(result.rows[0]);
        } catch (error) {
        // 23503 = foreign key violation: the wine does not exist.
        if ((error as { code?: string }).code === '23503') {
            throw new GraphQLError('Wine not found.', { extensions: { code: 'BAD_USER_INPUT' } });
        }
        throw error;
        }
    },

    async deleteReview(_parent: unknown, args: { wineId: string; userId: string }) {
        const result = await pool.query(
        'DELETE FROM review WHERE wine_id = $1 AND user_id = $2',
        [validateWineId(args.wineId), validateUserId(args.userId)],
        );
        return (result.rowCount ?? 0) > 0;
    },
    },

    FilterOptions: {
    types: (args: FilterArgs) => filterOptions(args, 'types'),
    countries: (args: FilterArgs) => filterOptions(args, 'countries'),
    grapes: (args: FilterArgs) => filterOptions(args, 'grapes'),
    harmonize: (args: FilterArgs) => filterOptions(args, 'harmonize'),
    },

    // Fields on Wine that are not columns in the wine table. They only run when the frontend asks for them.
    Wine: {
    async studentRating(wine: { id: string }) {
        const result = await pool.query<{ average: number | null; count: number }>(
        'SELECT AVG(rating)::float AS average, COUNT(*)::int AS count FROM review WHERE wine_id = $1',
        [Number(wine.id)],
        );
        return result.rows[0];
    },

    async reviews(wine: { id: string }, args: { first?: number | null }) {
        const result = await pool.query<ReviewRow>(
        'SELECT * FROM review WHERE wine_id = $1 ORDER BY updated_at DESC, id DESC LIMIT $2',
        [Number(wine.id), limitReviews(args.first, 10)],
        );
        return result.rows.map(toReview);
    },
    },

    Review: {
    async wine(review: { wineId: number }) {
        const result = await pool.query<WineRow>('SELECT * FROM wine WHERE id = $1', [review.wineId]);
        return toWine(result.rows[0]);
    },
    },
};