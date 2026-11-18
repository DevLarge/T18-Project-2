// Resolvers: the functions that fetch data for each field in the schema.
import { GraphQLError } from 'graphql';
import { AuthErrorCode, authError } from './auth/errors';
import { isForeignKeyViolation } from './db-errors';
import { pool } from './db';
import type { Context } from './context';
import { type ReviewRow, type WineRow } from './loaders';
import { validateReviewInput, validateWineId, type ReviewInput } from './review-input';
import {
    buildFilterOptionsQueries,
    buildWinesQuery,
    decodeCursor,
    encodeCursor,
    type FilterArgs,
    type WinesArgs,
} from './wine-query';
import { UPDATE_WINE_RATING_STATS } from './rating-stats';

// The most reviews one query can ask for.
const MAX_REVIEWS = 50;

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

// The author is resolved in Review.author, so a page of reviews looks up the usernames in one query.
function toReview(row: ReviewRow) {
    return {
        id: String(row.id),
        wineId: row.wine_id,
        userId: row.user_id,
        rating: Number(row.rating),
        comment: row.comment,
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
    };
}

/**
 * A page in the GraphQL connection format. `rows` holds one row more than `first`
 * when there is a next page; that row is only used to set hasNextPage.
 */
function toConnection<Row, Node>(
    rows: Row[],
    { first, offset, totalCount }: { first: number; offset: number; totalCount: number },
    toNode: (row: Row) => Node,
) {
    const edges = rows.slice(0, first).map((row, i) => ({
        cursor: encodeCursor(offset + i + 1),
        node: toNode(row),
    }));
    return {
        totalCount,
        edges,
        pageInfo: { hasNextPage: rows.length > first, endCursor: edges.at(-1)?.cursor ?? null },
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

            return toConnection(
                list.rows,
                { first: query.first, offset: query.offset, totalCount: count.rows[0].total },
                toWine,
            );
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

        // Null when logged out, so the wine page can ask for it whether the user is logged in or not.
        async myReview(_parent: unknown, args: { wineId: string }, { auth }: Context) {
            const wineId = validateWineId(args.wineId);
            const user = await auth.currentUser();
            if (!user) return null;

            const result = await pool.query<ReviewRow>(
                'SELECT * FROM review WHERE wine_id = $1 AND user_id = $2',
                [wineId, user.id],
            );
            return result.rows[0] ? toReview(result.rows[0]) : null;
        },
    },

    // The author is always the logged-in user from the session, never an argument.
    Mutation: {
        async saveReview(_parent: unknown, args: { input: ReviewInput }, { auth }: Context) {
            const user = await auth.requireUser();
            const review = validateReviewInput(args.input);
            try {
                // Adds the review, or updates the user's earlier review of the same wine.
                const result = await pool.query<ReviewRow>(
                    `INSERT INTO review (wine_id, user_id, rating, comment)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (wine_id, user_id)
                    DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
                    RETURNING *`,
                    [review.wineId, user.id, review.rating, review.comment],
                );
                // The new review counts in the wine's average right away.
                await pool.query(UPDATE_WINE_RATING_STATS, [review.wineId]);
                return toReview(result.rows[0]);
            } catch (error) {
                if (isForeignKeyViolation(error, 'review_wine_id_fkey')) {
                    throw new GraphQLError('Wine not found.', { extensions: { code: 'BAD_USER_INPUT' } });
                }
                // The account was deleted after the session was checked, in the same moment.
                if (isForeignKeyViolation(error, 'review_user_id_fkey')) {
                    throw authError(AuthErrorCode.UNAUTHENTICATED, 'You must be logged in.');
                }
                throw error;
            }
        },

        async deleteReview(_parent: unknown, args: { wineId: string }, { auth }: Context) {
            const user = await auth.requireUser();
            const wineId = validateWineId(args.wineId);
            const result = await pool.query('DELETE FROM review WHERE wine_id = $1 AND user_id = $2', [
                wineId,
                user.id,
            ]);
            const deleted = (result.rowCount ?? 0) > 0;
            if (deleted) await pool.query(UPDATE_WINE_RATING_STATS, [wineId]);
            return deleted;
        },
    },

    FilterOptions: {
        types: (args: FilterArgs) => filterOptions(args, 'types'),
        countries: (args: FilterArgs) => filterOptions(args, 'countries'),
        grapes: (args: FilterArgs) => filterOptions(args, 'grapes'),
        harmonize: (args: FilterArgs) => filterOptions(args, 'harmonize'),
    },

    // Fields on Wine that are not columns in the wine table. The loaders batch them,
    // so a page of 50 wines runs one query per field instead of 50.
    Wine: {
        studentRating(wine: { id: string }, _args: unknown, { loaders }: Context) {
            return loaders.studentRatings.load(Number(wine.id));
        },

        ratingDistribution(wine: { id: string }, _args: unknown, { loaders }: Context) {
            return loaders.ratingDistributions.load(Number(wine.id));
        },

        async reviews(wine: { id: string }, args: { first?: number | null }, { loaders }: Context) {
            const rows = await loaders.reviews(limitReviews(args.first, 10)).load(Number(wine.id));
            return rows.map(toReview);
        },
    },

    // User comes from auth/resolvers.ts. Fields that belong to other features are added here.
    User: {
        async reviews(user: { id: string }, args: { first?: number | null; after?: string | null }) {
            const userId = Number(user.id);
            const first = limitReviews(args.first, 10);
            const offset = decodeCursor(args.after);
            // The index review_user_updated covers both queries.
            const [list, count] = await Promise.all([
                pool.query<ReviewRow>(
                    `SELECT * FROM review
                    WHERE user_id = $1
                    ORDER BY updated_at DESC, id DESC
                    LIMIT $2 OFFSET $3`,
                    [userId, first + 1, offset],
                ),
                pool.query<{ total: number }>('SELECT count(*)::int AS total FROM review WHERE user_id = $1', [
                    userId,
                ]),
            ]);
            return toConnection(list.rows, { first, offset, totalCount: count.rows[0].total }, toReview);
        },
    },

    Review: {
        // Null for old anonymous reviews. The frontend chooses the text to show for them.
        author(review: { userId: number | null }, _args: unknown, { loaders }: Context) {
            return review.userId === null ? null : loaders.usernames.load(review.userId);
        },

        async wine(review: { wineId: number }, _args: unknown, { loaders }: Context) {
            const row = await loaders.wines.load(review.wineId);
            // The foreign key should make this impossible, but a clear error is better than a crash.
            if (!row) throw new GraphQLError('Wine not found.', { extensions: { code: 'NOT_FOUND' } });
            return toWine(row);
        },
    },
};