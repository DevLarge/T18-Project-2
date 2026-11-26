// Builds the SQL for the wines query. Kept separate from the database so it is easy to test.
import { GraphQLError } from 'graphql';
import { toSearchText } from './xwines-parse';

export type WineSort =
  'TOP_RATED' | 'MOST_RATED' | 'NAME_ASC' | 'NAME_DESC' | 'ABV_ASC' | 'ABV_DESC';

export interface WineFilter {
  types?: string[] | null;
  countryCodes?: string[] | null;
  grapes?: string[] | null;
  harmonize?: string[] | null;
  minRating?: number | null;
  minAbv?: number | null;
  maxAbv?: number | null;
}

export interface FilterArgs {
  search?: string | null;
  filter?: WineFilter | null;
}

export interface WinesArgs extends FilterArgs {
  sort?: WineSort | null;
  first?: number | null;
  after?: string | null;
}

export const MAX_PAGE_SIZE = 50;

// Enough for the filter panel. The Full dataset has far more grapes than anyone scrolls through.
export const MAX_FACET_VALUES = 40;

/**
 * «Best vurdert» puts wines with at least this many ratings first, so a 5.0 from five people
 * does not beat a 4.9 from hundreds. Wines with fewer ratings are not hidden, only sorted after
 * the others, so the number of hits stays the same for every sort order. Median is about 58.
 * The index wine_top_rated uses the same number: change the migration too if this changes.
 */
export const TOP_RATED_MIN_COUNT = 50;

// Only these ORDER BY clauses can ever reach the database. "id" last makes the order stable.
const ORDER_BY: Record<WineSort, string> = {
  TOP_RATED: `(community_count >= ${TOP_RATED_MIN_COUNT}) DESC, community_avg DESC NULLS LAST, community_count DESC, id`,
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

/** No catalogue is this large. Larger offsets would only make the database fail. */
const MAX_OFFSET = 1_000_000_000;

export function decodeCursor(cursor: string | null | undefined): number {
  if (!cursor) return 0;
  const match = /^offset:(\d{1,10})$/.exec(Buffer.from(cursor, 'base64').toString('utf8'));
  const offset = match ? Number(match[1]) : NaN;
  if (!Number.isInteger(offset) || offset > MAX_OFFSET) {
    throw new GraphQLError('Invalid cursor.', { extensions: { code: 'BAD_USER_INPUT' } });
  }
  return offset;
}

/** Escapes % and _ so the user's text is matched literally by LIKE and ILIKE. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** More words than this are ignored, so one request cannot ask for hundreds of conditions. */
export const MAX_SEARCH_WORDS = 10;

/** The words of the search text, lowercase and without accents. A word is listed once. */
export function toSearchWords(search: string | null | undefined): string[] {
  const words = toSearchText(search ?? '')
    .split(' ')
    .filter(Boolean);
  return [...new Set(words)].slice(0, MAX_SEARCH_WORDS);
}

/** Adds a value to params and returns its placeholder ($1, $2, ...). Never put user input in the SQL string. */
export function addParam(params: unknown[], value: unknown): string {
  params.push(value);
  return `$${params.length}`;
}

/** The search and the filters as WHERE conditions. `omit` leaves out one filter, for the counts. */
function buildWhere(args: FilterArgs, params: unknown[], omit?: keyof WineFilter): string[] {
  const where: string[] = [];
  const param = (value: unknown) => addParam(params, value);

  // One condition per word, so the words can come in any order and with other words between
  // them: «noir pinot» finds Pinot Noir. Each condition can use the trigram index.
  for (const word of toSearchWords(args.search)) {
    where.push(`search_text ILIKE ${param(`%${escapeLike(word)}%`)}`);
  }

  const filter: WineFilter = { ...args.filter, ...(omit && { [omit]: null }) };
  if (filter.types?.length) where.push(`type = ANY(${param(filter.types)})`);
  if (filter.countryCodes?.length) where.push(`country_code = ANY(${param(filter.countryCodes)})`);
  // && means "the lists have at least one value in common".
  if (filter.grapes?.length) where.push(`grapes && ${param(filter.grapes)}::text[]`);
  if (filter.harmonize?.length) where.push(`harmonize && ${param(filter.harmonize)}::text[]`);
  if (filter.minRating != null) where.push(`community_avg >= ${param(filter.minRating)}`);
  if (filter.minAbv != null) where.push(`abv >= ${param(filter.minAbv)}`);
  if (filter.maxAbv != null) where.push(`abv <= ${param(filter.maxAbv)}`);
  return where;
}

const toWhereSql = (where: string[]) => (where.length ? `WHERE ${where.join(' AND ')}` : '');

/**
 * One count query per filter group, for the numbers in the filter panel. Each query leaves
 * out the group's own filter: with "Red" selected, "White" still shows what it would add.
 */
export function buildFilterOptionsQueries(args: FilterArgs) {
  const query = (omit: keyof WineFilter, build: (where: string[]) => string) => {
    const params: unknown[] = [];
    return { sql: build(buildWhere(args, params, omit)), params };
  };
  // Grapes and food are lists on each wine, so each value in a list becomes its own row.
  const listValues = (column: 'grapes' | 'harmonize') => (where: string[]) =>
    `SELECT value, value AS label, count(*)::int AS count
        FROM wine CROSS JOIN LATERAL unnest(${column}) AS value ${toWhereSql(where)}
        GROUP BY value ORDER BY count DESC, value LIMIT ${MAX_FACET_VALUES}`;

  return {
    types: query(
      'types',
      (where) => `SELECT type AS value, type AS label, count(*)::int AS count
        FROM wine ${toWhereSql(where)} GROUP BY type ORDER BY count DESC, type`,
    ),
    countries: query(
      'countryCodes',
      (where) => `SELECT country_code AS value, max(country) AS label, count(*)::int AS count
        FROM wine ${toWhereSql([...where, 'country_code IS NOT NULL'])}
        GROUP BY country_code ORDER BY count DESC, label`,
    ),
    grapes: query('grapes', listValues('grapes')),
    harmonize: query('harmonize', listValues('harmonize')),
  };
}

export function buildWinesQuery(args: WinesArgs) {
  const params: unknown[] = [];
  const whereSql = toWhereSql(buildWhere(args, params));
  const orderBy = ORDER_BY[args.sort ?? 'TOP_RATED'];
  if (!orderBy) throw new Error('Invalid sort.');

  const first = Math.min(Math.max(args.first ?? 24, 1), MAX_PAGE_SIZE);
  const offset = decodeCursor(args.after);
  const countParams = [...params];

  // Fetch one extra row to know if there is a next page.
  const listSql = `SELECT * FROM wine ${whereSql} ORDER BY ${orderBy}
    LIMIT ${addParam(params, first + 1)} OFFSET ${addParam(params, offset)}`;
  const countSql = `SELECT count(*)::int AS total FROM wine ${whereSql}`;

  return { listSql, listParams: params, countSql, countParams, first, offset };
}
