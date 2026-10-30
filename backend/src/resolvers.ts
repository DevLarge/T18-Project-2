// Resolvers: the functions that fetch data for each field in the schema.
import { pool } from './db';
import { buildWinesQuery, encodeCursor, type WinesArgs } from './wine-query';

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

    async filterOptions() {
        const [types, countries] = await Promise.all([
        pool.query(`SELECT type AS value, type AS label, count(*)::int AS count
            FROM wine GROUP BY type ORDER BY count DESC, type`),
        pool.query(`SELECT country_code AS value, max(country) AS label, count(*)::int AS count
            FROM wine WHERE country_code IS NOT NULL
            GROUP BY country_code ORDER BY count DESC, label`),
        ]);
        return { types: types.rows, countries: countries.rows };
    },
    },
};