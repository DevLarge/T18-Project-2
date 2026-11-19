import { describe, expect, it } from 'vitest';
import { decodeIdCursor, encodeIdCursor, toConnection } from './connection';

describe('toConnection', () => {
    const page = (rows: number[], first: number) =>
        toConnection({
            rows,
            first,
            totalCount: 10,
            toNode: (row) => ({ id: row }),
            cursorFor: (row) => encodeIdCursor(row),
        });

    it('uses the extra row only to tell that there is a next page', () => {
        const result = page([9, 8, 7], 2);
        expect(result.edges.map((edge) => edge.node.id)).toEqual([9, 8]);
        expect(result.pageInfo).toEqual({ hasNextPage: true, endCursor: encodeIdCursor(8) });
        expect(result.totalCount).toBe(10);
    });

    it('has no next page and no end cursor when the page is empty', () => {
        expect(page([], 2).pageInfo).toEqual({ hasNextPage: false, endCursor: null });
    });
});

describe('id cursors', () => {
    it('round-trips an id', () => {
        expect(decodeIdCursor(encodeIdCursor(4821))).toBe(4821);
        expect(decodeIdCursor(encodeIdCursor(2_147_483_647))).toBe(2_147_483_647);
        expect(decodeIdCursor(null)).toBeNull();
        expect(decodeIdCursor(undefined)).toBeNull();
    });

    it.each([
        ['not base64 at all', 'not-a-cursor'],
        ['an offset cursor', Buffer.from('offset:10').toString('base64')],
        ['a negative id', Buffer.from('id:-1').toString('base64')],
        ['id 0', Buffer.from('id:0').toString('base64')],
        ['an id above the largest database integer', Buffer.from('id:2147483648').toString('base64')],
        ['a very long number', Buffer.from(`id:${'9'.repeat(25)}`).toString('base64')],
    ])('rejects %s with BAD_USER_INPUT', (_name, cursor) => {
        expect(() => decodeIdCursor(cursor)).toThrow(
            expect.objectContaining({ extensions: { code: 'BAD_USER_INPUT' } }),
        );
    });
});
