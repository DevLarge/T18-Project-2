// Pages in the GraphQL connection format ({ totalCount, edges, pageInfo }), shared by the wine
// search, a user's reviews and a user's wine lists.
import { GraphQLError } from 'graphql';

/**
 * A page from `rows`, which holds one row more than `first` when there is a next page.
 * That extra row is only used to set hasNextPage.
 */
export function toConnection<Row, Node>({
    rows,
    first,
    totalCount,
    toNode,
    cursorFor,
}: {
    rows: Row[];
    first: number;
    totalCount: number;
    toNode: (row: Row) => Node;
    /** The cursor that points just after this row. `index` is its place on the page. */
    cursorFor: (row: Row, index: number) => string;
}) {
    const edges = rows.slice(0, first).map((row, index) => ({
        cursor: cursorFor(row, index),
        node: toNode(row),
    }));
    return {
        totalCount,
        edges,
        pageInfo: { hasNextPage: rows.length > first, endCursor: edges.at(-1)?.cursor ?? null },
    };
}

/*
 * Cursors for lists that belong to a user (reviews, wine lists). They hold the id of the last row
 * on the page, and the next page asks for ids below it ("keyset pagination"). Rows are sorted by
 * id, newest first, and an id never changes, so a row that is edited while someone is paging is
 * neither skipped nor shown twice. An offset would move when rows are added or removed.
 */

/** The largest value of a PostgreSQL `integer`. A larger id cannot exist, and the query would fail. */
const MAX_INTEGER = 2_147_483_647;

export function encodeIdCursor(id: number): string {
    return Buffer.from(`id:${id}`).toString('base64');
}

/** The id in the cursor, or null without one. A cursor the API did not make gives BAD_USER_INPUT. */
export function decodeIdCursor(cursor: string | null | undefined): number | null {
    if (!cursor) return null;
    const match = /^id:(\d{1,10})$/.exec(Buffer.from(cursor, 'base64').toString('utf8'));
    const id = match ? Number(match[1]) : NaN;
    if (!Number.isInteger(id) || id <= 0 || id > MAX_INTEGER) {
        throw new GraphQLError('Invalid cursor.', { extensions: { code: 'BAD_USER_INPUT' } });
    }
    return id;
}
