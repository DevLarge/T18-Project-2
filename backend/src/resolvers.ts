// Resolvers: the functions that fetch data for each field in the schema.
import { pool } from './db';
import {
    buildFilterOptionsQueries,
    buildWinesQuery,
    encodeCursor,
    type FilterArgs,
    type WinesArgs,
} from './wine-query';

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
    },

    FilterOptions: {
    types: (args: FilterArgs) => filterOptions(args, 'types'),
    countries: (args: FilterArgs) => filterOptions(args, 'countries'),
    grapes: (args: FilterArgs) => filterOptions(args, 'grapes'),
    harmonize: (args: FilterArgs) => filterOptions(args, 'harmonize'),
    },
};