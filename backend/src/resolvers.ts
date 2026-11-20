// Resolvers: the functions that fetch data for each field in the schema.
import { GraphQLError } from 'graphql';
import { AuthErrorCode, authError } from './auth/errors';
import { decodeIdCursor, encodeIdCursor, toConnection } from './connection';
import { isForeignKeyViolation } from './db-errors';
import { pool, withTransaction } from './db';
import type { Context } from './context';
import { setWineInList } from './lists/wine-lists';
import { type ReviewRow, type WineRow } from './loaders';
import { validateReviewInput, validateWineId, type ReviewInput } from './review-input';
import {
    buildFilterOptionsQueries,
    buildWinesQuery,
    encodeCursor,
    type FilterArgs,
    type WinesArgs,
} from './wine-query';
import { UPDATE_WINE_RATING_STATS } from './rating-stats';

// The most reviews one query can ask for.
const MAX_REVIEWS = 50;

// Converts database names (snake_case) to GraphQL names (camelCase). Also used by the lists.
export function toWine(row: WineRow) {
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

            return toConnection({
                rows: list.rows,
                first: query.first,
                totalCount: count.rows[0].total,
                toNode: toWine,
                cursorFor: (_row, index) => encodeCursor(query.offset + index + 1),
            });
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
        async saveReview(_parent: unknown, args: { input: ReviewInput }, { auth, loaders }: Context) {
            const user = await auth.requireUser();
            const review = validateReviewInput(args.input);
            try {
                // All or nothing: the review, the wine on «Har prøvd», and the wine's average.
                const row = await withTransaction(async (client) => {
                    // Adds the review, or updates the user's earlier review of the same wine.
                    const result = await client.query<ReviewRow>(
                        `INSERT INTO review (wine_id, user_id, rating, comment)
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT (wine_id, user_id)
                        DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
                        RETURNING *`,
                        [review.wineId, user.id, review.rating, review.comment],
                    );
                    // Rule: a reviewed wine has been tried. This also takes it off «Vil prøve».
                    await setWineInList(client, {
                        userId: user.id,
                        wineId: review.wineId,
                        list: 'TRIED',
                        inList: true,
                    });
                    // The new review counts in the wine's average right away.
                    await client.query(UPDATE_WINE_RATING_STATS, [review.wineId]);
                    return result.rows[0];
                });
                loaders.myLists(user.id).clear(review.wineId);
                return toReview(row);
            } catch (error) {
                if (isForeignKeyViolation(error, 'review_wine_id_fkey')) {
                    throw new GraphQLError('Wine not found.', { extensions: { code: 'BAD_USER_INPUT' } });
                }
                // The account was deleted after the session was checked, in the same moment.
                if (
                    isForeignKeyViolation(error, 'review_user_id_fkey') ||
                    isForeignKeyViolation(error, 'user_wine_user_id_fkey')
                ) {
                    throw authError(AuthErrorCode.UNAUTHENTICATED, 'You must be logged in.');
                }
                throw error;
            }
        },

        // The wine stays on «Har prøvd»: the user has still tried it.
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
        // By when the review was given, newest or oldest first. The order is by id, which an edit
        // does not change, so editing a review while someone pages through the list neither skips
        // nor repeats one. The cursor is the id of the last review on the page, in both orders.
        async reviews(
            user: { id: string },
            args: { first?: number | null; after?: string | null; order?: 'NEWEST' | 'OLDEST' | null },
        ) {
            const userId = Number(user.id);
            const first = limitReviews(args.first, 10);
            const afterId = decodeIdCursor(args.after);
            // Fixed SQL for each order, never text from the request. The index review_user_id
            // (user_id, id DESC) covers both, read forwards or backwards.
            const page =
                args.order === 'OLDEST'
                    ? `SELECT * FROM review
                    WHERE user_id = $1 AND ($2::integer IS NULL OR id > $2)
                    ORDER BY id ASC
                    LIMIT $3`
                    : `SELECT * FROM review
                    WHERE user_id = $1 AND ($2::integer IS NULL OR id < $2)
                    ORDER BY id DESC
                    LIMIT $3`;
            const [list, count] = await Promise.all([
                pool.query<ReviewRow>(page, [userId, afterId, first + 1]),
                pool.query<{ total: number }>('SELECT count(*)::int AS total FROM review WHERE user_id = $1', [
                    userId,
                ]),
            ]);
            return toConnection({
                rows: list.rows,
                first,
                totalCount: count.rows[0].total,
                toNode: toReview,
                cursorFor: (row) => encodeIdCursor(row.id),
            });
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