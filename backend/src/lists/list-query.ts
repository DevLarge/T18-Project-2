// Builds the SQL for one page of a user's wine list (User.wines). Kept apart from the database,
// like wine-query.ts, so the sort orders and the cursor can be tested without PostgreSQL.
import { GraphQLError } from 'graphql';
import { decodeIdCursor, encodeIdCursor, MAX_INTEGER } from '../connection';
import type { WineRow } from '../loaders';
import type { WineList } from './wine-lists';

/** The same values as the GraphQL enum WineListSort. */
export const WINE_LIST_SORTS = ['NEWEST', 'OWN_RATING', 'COMMUNITY_RATING', 'NAME'] as const;
export type WineListSort = (typeof WINE_LIST_SORTS)[number];

/** How a sort order other than NEWEST compares two wines. NEWEST needs only the row id. */
interface SortKey {
  /** The SQL to sort by. Never null, so a cursor can always be compared with it. */
  sql: string;
  /** What the value in the cursor is cast to in the query. */
  type: 'numeric' | 'text';
  descending: boolean;
}

/*
 * Only these expressions can ever reach the database: the sort order picks one by name, and
 * nothing from the request is put in the SQL. A wine without a rating counts as 0, below the
 * lowest possible rating (0.5), so it comes last. Every order ends with the row id, newest
 * added first, so two wines with the same value always come in the same order.
 */
const SORT_KEYS: Record<Exclude<WineListSort, 'NEWEST'>, SortKey> = {
  // The rating of the user who owns the list, not of the one asking, so it means the same on
  // every profile.
  OWN_RATING: { sql: 'COALESCE(review.rating, 0)', type: 'numeric', descending: true },
  COMMUNITY_RATING: { sql: 'COALESCE(wine.community_avg, 0)', type: 'numeric', descending: true },
  NAME: { sql: 'wine.name', type: 'text', descending: false },
};

const JOIN_WINE = 'JOIN wine ON wine.id = user_wine.wine_id';

/** The owner's review of each wine, for OWN_RATING. At most one per user and wine (review_wine_user_key). */
const JOIN_OWN_REVIEW =
  'LEFT JOIN review ON review.user_id = user_wine.user_id AND review.wine_id = user_wine.wine_id';

const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });

/** A row of the wine table, plus the id of its row in the list and the value it was sorted by. */
export interface ListedWineRow extends WineRow {
  entry_id: number;
  /** The sort value as text, for the cursor. Null for NEWEST, which needs only entry_id. */
  sort_key: string | null;
}

/*
 * Cursors. NEWEST keeps the plain id cursor from connection.ts, so pages loaded before the sort
 * orders existed still work. The other orders also need the value of the last wine on the page,
 * and the name of the order, so a cursor is never used with an order it was not made for:
 * "sort:NAME:42:Château Margaux", base64-encoded. The value is last, as a name can hold a colon.
 */

/** No wine name in X-Wines comes close. Anything longer is not a cursor the API made. */
const MAX_CURSOR_VALUE_LENGTH = 1000;
const NUMERIC_VALUE = /^\d(\.\d{1,2})?$/;

/** The cursor that points just after this row, in this order. */
export function encodeListCursor(sort: WineListSort, row: ListedWineRow): string {
  if (sort === 'NEWEST') return encodeIdCursor(row.entry_id);
  return Buffer.from(`sort:${sort}:${row.entry_id}:${row.sort_key}`).toString('base64');
}

interface ListCursor {
  id: number;
  /** The sort value of the last wine on the page. Null for NEWEST. */
  value: string | null;
}

/** The cursor's position, or null without one. A cursor for another order gives BAD_USER_INPUT. */
export function decodeListCursor(
  sort: WineListSort,
  cursor: string | null | undefined,
): ListCursor | null {
  if (!cursor) return null;
  if (sort === 'NEWEST') {
    const id = decodeIdCursor(cursor);
    return id === null ? null : { id, value: null };
  }

  const match = /^sort:([A-Z_]+):(\d{1,10}):(.*)$/s.exec(
    Buffer.from(cursor, 'base64').toString('utf8'),
  );
  if (!match) throw badInput('Invalid cursor.');
  const [, cursorSort, idText, value] = match;
  if (cursorSort !== sort) throw badInput('The cursor belongs to another sort order.');

  // The id and the value must be ones the query can compare with, or PostgreSQL would fail.
  const id = Number(idText);
  const validId = id > 0 && id <= MAX_INTEGER;
  const validValue =
    SORT_KEYS[sort].type === 'numeric'
      ? NUMERIC_VALUE.test(value)
      : value.length <= MAX_CURSOR_VALUE_LENGTH && !value.includes('\0');
  if (!validId || !validValue) throw badInput('Invalid cursor.');
  return { id, value };
}

/** Adds a value to params and returns its placeholder ($1, $2, ...). Never put user input in the SQL string. */
function addParam(params: unknown[], value: unknown): string {
  params.push(value);
  return `$${params.length}`;
}

/** The parts of a query on their own lines, leaving out the ones that are false. */
const lines = (...parts: (string | false)[]) => parts.filter(Boolean).join('\n');

export interface ListPageArgs {
  userId: number;
  list: WineList;
  sort?: WineListSort | null;
  /** Only wines whose shared rating is at least this, 0 to 5. Leaves out wines without ratings. */
  minRating?: number | null;
  first: number;
  after?: string | null;
}

/**
 * The SQL for one page of the list (one row more than `first`, to know if there is a next
 * page), and for the number of wines on it in all. Only the page depends on the cursor.
 */
export function buildListPageQuery({ userId, list, sort, minRating, first, after }: ListPageArgs) {
  const order: WineListSort = sort ?? 'NEWEST';
  if (!WINE_LIST_SORTS.includes(order)) throw new Error('Invalid sort.');
  if (minRating != null && !(minRating >= 0 && minRating <= 5)) {
    throw badInput('minRating must be between 0 and 5.');
  }
  const cursor = decodeListCursor(order, after);
  const key = order === 'NEWEST' ? null : SORT_KEYS[order];

  const params: unknown[] = [];
  const where = [
    `user_wine.user_id = ${addParam(params, userId)}`,
    `user_wine.list = ${addParam(params, list)}`,
  ];
  if (minRating != null) where.push(`wine.community_avg >= ${addParam(params, minRating)}`);
  const countSql = lines(
    'SELECT count(*)::int AS total FROM user_wine',
    minRating != null && JOIN_WINE,
    `WHERE ${where.join(' AND ')}`,
  );
  const countParams = [...params];

  // Keyset pagination: the rows after the cursor in the same order, so a wine added to or
  // taken off the list meanwhile neither skips nor repeats a wine on the next page.
  if (cursor) {
    const id = addParam(params, cursor.id);
    if (key) {
      const value = `${addParam(params, cursor.value)}::${key.type}`;
      const beyond = key.descending ? '<' : '>';
      where.push(
        `(${key.sql} ${beyond} ${value} OR (${key.sql} = ${value} AND user_wine.id < ${id}))`,
      );
    } else {
      where.push(`user_wine.id < ${id}`);
    }
  }

  const listSql = lines(
    `SELECT wine.*, user_wine.id AS entry_id, ${key ? `(${key.sql})::text` : 'NULL'} AS sort_key`,
    'FROM user_wine',
    JOIN_WINE,
    order === 'OWN_RATING' && JOIN_OWN_REVIEW,
    `WHERE ${where.join(' AND ')}`,
    `ORDER BY ${key ? `${key.sql} ${key.descending ? 'DESC' : 'ASC'}, ` : ''}user_wine.id DESC`,
    `LIMIT ${addParam(params, first + 1)}`,
  );

  return { listSql, listParams: params, countSql, countParams, sort: order };
}
