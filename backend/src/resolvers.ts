// Resolvers: the functions that fetch data for each field in the schema.
import { GraphQLError } from 'graphql';
import { pool } from './db';
import type { Context } from './context';
import { type ReviewRow, type WineRow } from './loaders';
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

// The browser's UUID is not in the review table at all, so it can never be sent to other users.
function toReview(row: ReviewRow) {
    return {
        id: String(row.id),
        wineId: row.wine_id,
        rating: Number(row.rating),
        comment: row.comment,
        author: authorName(row.student_id),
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
                `SELECT review.*
                FROM review
                JOIN student ON student.id = review.student_id
                WHERE review.wine_id = $1 AND student.user_id = $2`,
                [validateWineId(args.wineId), validateUserId(args.userId)],
            );
            return result.rows[0] ? toReview(result.rows[0]) : null;
        },
    },

    Mutation: {
        async saveReview(_parent: unknown, args: { input: ReviewInput }) {
            const review = validateReviewInput(args.input);
            try {
                // One statement: finds or creates the student, then adds the review or updates the old one.
                // If the wine does not exist, nothing is saved, not even the student.
                const result = await pool.query<ReviewRow>(
                    `WITH found_student AS (
                        INSERT INTO student (user_id) VALUES ($2)
                        ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
                        RETURNING id
                    )
                    INSERT INTO review (wine_id, student_id, rating, comment)
                    SELECT $1, id, $3, $4 FROM found_student
                    ON CONFLICT (wine_id, student_id)
                    DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
                    RETURNING *`,
                    [review.wineId, review.userId, review.rating, review.comment],
                );
                                   // The new review counts in the wine's average right away.
                await pool.query(UPDATE_WINE_RATING_STATS, [review.wineId]);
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
            const wineId = validateWineId(args.wineId);
                const result = await pool.query(
                    `DELETE FROM review
                    USING student
                    WHERE review.student_id = student.id AND review.wine_id = $1 AND student.user_id = $2`,
                [wineId, validateUserId(args.userId)],
            );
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

    Review: {
        async wine(review: { wineId: number }, _args: unknown, { loaders }: Context) {
            const row = await loaders.wines.load(review.wineId);
            // The foreign key should make this impossible, but a clear error is better than a crash.
            if (!row) throw new GraphQLError('Wine not found.', { extensions: { code: 'NOT_FOUND' } });
            return toWine(row);
        },
    },
};