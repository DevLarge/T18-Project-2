// Builds the SQL for one page of a user's reviews (User.reviews). Kept apart from the database,
// like wine-query.ts and lists/list-query.ts, so it can be tested without PostgreSQL.
import { addParam, escapeLike, toSearchWords } from './wine-query';

/** The same values as the GraphQL enum ReviewOrder. */
export type ReviewOrder = 'NEWEST' | 'OLDEST';

/**
 * Text folded in SQL the same way as toSearchText in xwines-parse.ts folds it in JavaScript:
 * split into letters and accents (NFD), without the accents, lowercase. «Rosé» and «ROSE» both
 * become «rose», and so match the search words, which toSearchWords folds in JavaScript. As in
 * the wine search, «å» becomes «a», while «æ» and «ø» are letters of their own and stay.
 */
const fold = (column: string) =>
  `lower(regexp_replace(normalize(${column}, NFD), '[\\u0300-\\u036f]', '', 'g'))`;

/** The wine's name and the comment, folded once per review, for the search to compare with. */
const FROM_WITH_FOLDED_TEXT = `review
        JOIN wine ON wine.id = review.wine_id
        CROSS JOIN LATERAL (
            SELECT ${fold('wine.name')} AS wine_name, ${fold('review.comment')} AS comment
        ) AS folded`;

export interface UserReviewsArgs {
  userId: number;
  order?: ReviewOrder | null;
  /** Every word must be in the wine's name or in the comment. Blank: every review. */
  search?: string | null;
  first: number;
  /** The id of the last review on the page before, from the cursor. */
  afterId: number | null;
}

/**
 * The SQL for one page of the user's reviews (one row more than `first`, to know if there is a
 * next page), and for the number of matching reviews in all.
 *
 * The order is by id, which an edit does not change, so editing a review while someone pages
 * neither skips nor repeats one. The index review_user_id (user_id, id DESC) finds the user's
 * reviews, read forwards or backwards. With a search, those few reviews are then folded and
 * compared, which needs no index of its own.
 */
export function buildUserReviewsQuery({ userId, order, search, first, afterId }: UserReviewsArgs) {
  const oldestFirst = order === 'OLDEST';
  const params: unknown[] = [];
  const where = [`review.user_id = ${addParam(params, userId)}`];

  // One condition per word, so the words can come in any order, as in the wine search. A word
  // may be in the name and another in the comment: «chianti lam» finds Chianti «perfekt til lam».
  const words = toSearchWords(search);
  for (const word of words) {
    const pattern = addParam(params, `%${escapeLike(word)}%`);
    where.push(`(folded.wine_name LIKE ${pattern} OR folded.comment LIKE ${pattern})`);
  }
  const from = words.length > 0 ? FROM_WITH_FOLDED_TEXT : 'review';

  const countSql = `SELECT count(*)::int AS total FROM ${from} WHERE ${where.join(' AND ')}`;
  const countParams = [...params];

  if (afterId !== null) {
    where.push(`review.id ${oldestFirst ? '>' : '<'} ${addParam(params, afterId)}`);
  }
  const listSql = `SELECT review.* FROM ${from}
        WHERE ${where.join(' AND ')}
        ORDER BY review.id ${oldestFirst ? 'ASC' : 'DESC'}
        LIMIT ${addParam(params, first + 1)}`;

  return { listSql, listParams: params, countSql, countParams };
}
