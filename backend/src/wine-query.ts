// Builds the SQL for the wines query. Kept separate from the database so it is easy to test.
import { GraphQLError } from 'graphql';
import { toSearchText } from './xwines-parse';

export type WineSort = 'TOP_RATED' | 'MOST_RATED' | 'NAME_ASC' | 'NAME_DESC' | 'ABV_ASC' | 'ABV_DESC';

export interface WineFilter {
    types?: string[] | null;
    countryCodes?: string[] | null;
    grapes?: string[] | null;
    harmonize?: string[] | null;
    minRating?: number | null;
    minAbv?: number | null;
    maxAbv?: number | null;
}

export interface WinesArgs {
    search?: string | null;
    filter?: WineFilter | null;
    sort?: WineSort | null;
    first?: number | null;
    after?: string | null;
}

export const MAX_PAGE_SIZE = 50;

// Only these ORDER BY clauses can ever reach the database. "id" last makes the order stable.
const ORDER_BY: Record<WineSort, string> = {
    TOP_RATED: 'community_avg DESC NULLS LAST, community_count DESC, id',
    MOST_RATED: 'community_count DESC, community_avg DESC NULLS LAST, id',
    NAME_ASC: 'name ASC, id',
    NAME_DESC: 'name DESC, id',
    ABV_ASC: 'abv ASC NULLS LAST, id',
    ABV_DESC: 'abv DESC NULLS LAST, id',
};

// The cursor is the position in the list, base64-encoded so the frontend treats it as a "black box".
export function encodeCursor(offset: number): string {
    return Buffer.from(`offset:${offset}`).toString('base64');
}

export function decodeCursor(cursor: string | null | undefined): number {
    if (!cursor) return 0;
    const match = /^offset:(\d+)$/.exec(Buffer.from(cursor, 'base64').toString('utf8'));
    if (!match) {
    throw new GraphQLError('Invalid cursor.', { extensions: { code: 'BAD_USER_INPUT' } });
    }
    return Number(match[1]);
}

/** Escapes % and _ so the user's text is matched literally by ILIKE. */
function escapeLike(text: string): string {
    return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function buildWinesQuery(args: WinesArgs) {
    const where: string[] = [];
    const params: unknown[] = [];
  // Adds a value to params and returns its placeholder ($1, $2, ...). Never put user input in the SQL string.
    const param = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
    };

    const search = toSearchText(args.search ?? '');
    if (search) where.push(`search_text ILIKE ${param(`%${escapeLike(search)}%`)}`);

    const filter = args.filter ?? {};
    if (filter.types?.length) where.push(`type = ANY(${param(filter.types)})`);
    if (filter.countryCodes?.length) where.push(`country_code = ANY(${param(filter.countryCodes)})`);
  // && means "the lists have at least one value in common".
    if (filter.grapes?.length) where.push(`grapes && ${param(filter.grapes)}::text[]`);
    if (filter.harmonize?.length) where.push(`harmonize && ${param(filter.harmonize)}::text[]`);
    if (filter.minRating != null) where.push(`community_avg >= ${param(filter.minRating)}`);
    if (filter.minAbv != null) where.push(`abv >= ${param(filter.minAbv)}`);
    if (filter.maxAbv != null) where.push(`abv <= ${param(filter.maxAbv)}`);

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderBy = ORDER_BY[args.sort ?? 'TOP_RATED'];
    if (!orderBy) throw new Error('Invalid sort.');

    const first = Math.min(Math.max(args.first ?? 24, 1), MAX_PAGE_SIZE);
    const offset = decodeCursor(args.after);
    const countParams = [...params];

  // Fetch one extra row to know if there is a next page.
  const listSql = `SELECT * FROM wine ${whereSql} ORDER BY ${orderBy}
    LIMIT ${param(first + 1)} OFFSET ${param(offset)}`;
    const countSql = `SELECT count(*)::int AS total FROM wine ${whereSql}`;

    return { listSql, listParams: params, countSql, countParams, first, offset };
}