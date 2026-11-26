import { describe, expect, it } from 'vitest';
import { encodeIdCursor } from '../connection';
import {
  buildListPageQuery,
  decodeListCursor,
  encodeListCursor,
  WINE_LIST_SORTS,
  type ListedWineRow,
  type WineListSort,
} from './list-query';

// The order itself is tested against PostgreSQL in lists-api.db.test.ts. These tests cover what
// can be checked without a database: which SQL can be built, and the cursors.

const base = { userId: 7, list: 'TRIED' as const, first: 2 };
const row = (entry_id: number, sort_key: string | null) =>
  ({ entry_id, sort_key }) as ListedWineRow;
const cursor = (text: string) => Buffer.from(text).toString('base64');
const badInput = expect.objectContaining({ extensions: { code: 'BAD_USER_INPUT' } });

describe('buildListPageQuery', () => {
  it('sorts by newest added when no sort is given, as before the sort orders existed', () => {
    const query = buildListPageQuery(base);
    expect(query.sort).toBe('NEWEST');
    expect(query.listSql).toContain('ORDER BY user_wine.id DESC');
    expect(query.listSql).not.toContain('review');
    expect(query.listParams).toEqual([7, 'TRIED', 3]);
  });

  it.each(WINE_LIST_SORTS)(
    'ends the order for %s with the row id, so it is always the same',
    (sort) => {
      expect(buildListPageQuery({ ...base, sort }).listSql).toMatch(
        /ORDER BY [^\n]*user_wine\.id DESC\nLIMIT/,
      );
    },
  );

  it('sorts by the rating of the user who owns the list, not by anyone else', () => {
    const { listSql } = buildListPageQuery({ ...base, sort: 'OWN_RATING' });
    expect(listSql).toContain(
      'LEFT JOIN review ON review.user_id = user_wine.user_id AND review.wine_id = user_wine.wine_id',
    );
    expect(listSql).toContain('ORDER BY COALESCE(review.rating, 0) DESC');
  });

  it('puts wines without a rating last, and sorts names A to Z', () => {
    expect(buildListPageQuery({ ...base, sort: 'COMMUNITY_RATING' }).listSql).toContain(
      'ORDER BY COALESCE(wine.community_avg, 0) DESC',
    );
    expect(buildListPageQuery({ ...base, sort: 'NAME' }).listSql).toContain(
      'ORDER BY wine.name ASC',
    );
  });

  it('filters on the shared rating in both the page and the count', () => {
    const query = buildListPageQuery({ ...base, sort: 'NAME', minRating: 4 });
    expect(query.listSql).toContain('wine.community_avg >= $3');
    expect(query.countSql).toContain('wine.community_avg >= $3');
    expect(query.countParams).toEqual([7, 'TRIED', 4]);
    // Without minRating, the count needs only user_wine.
    expect(buildListPageQuery(base).countSql).not.toContain('JOIN');
  });

  it('accepts minRating from 0 to 5, and refuses anything else', () => {
    for (const minRating of [0, 2.5, 5]) {
      expect(() => buildListPageQuery({ ...base, minRating })).not.toThrow();
    }
    for (const minRating of [-0.5, 5.5, Number.NaN]) {
      expect(() => buildListPageQuery({ ...base, minRating })).toThrow(badInput);
    }
  });

  it('refuses a sort order that is not in the list', () => {
    const sort = 'wine.name; DROP TABLE wine' as WineListSort;
    expect(() => buildListPageQuery({ ...base, sort })).toThrow('Invalid sort.');
  });

  it('pages after the cursor with keyset conditions, and the count ignores the cursor', () => {
    const after = encodeListCursor('COMMUNITY_RATING', row(40, '4.50'));
    const query = buildListPageQuery({ ...base, sort: 'COMMUNITY_RATING', after });
    expect(query.listSql).toContain(
      '(COALESCE(wine.community_avg, 0) < $4::numeric OR (COALESCE(wine.community_avg, 0) = $4::numeric AND user_wine.id < $3))',
    );
    expect(query.listParams).toEqual([7, 'TRIED', 40, '4.50', 3]);
    expect(query.countSql).not.toContain('$3');

    const byName = buildListPageQuery({
      ...base,
      sort: 'NAME',
      after: encodeListCursor('NAME', row(40, 'Bravo')),
    });
    expect(byName.listSql).toContain('wine.name > $4::text');
  });

  it('never puts a value from the cursor in the SQL itself', () => {
    const name = "Bravo'; DROP TABLE wine; --";
    const query = buildListPageQuery({
      ...base,
      sort: 'NAME',
      after: encodeListCursor('NAME', row(40, name)),
    });
    expect(query.listSql).not.toContain('DROP TABLE');
    expect(query.listParams).toContain(name);
  });
});

describe('list cursors', () => {
  it('uses the plain id cursor for NEWEST, so pages loaded before the sort orders still work', () => {
    expect(encodeListCursor('NEWEST', row(12, null))).toBe(encodeIdCursor(12));
    expect(decodeListCursor('NEWEST', encodeIdCursor(12))).toEqual({ id: 12, value: null });
  });

  it.each([
    ['OWN_RATING', '4.5'],
    ['OWN_RATING', '0'],
    ['COMMUNITY_RATING', '3.75'],
    ['NAME', 'Château: Øst, «Réserve»'],
    ['NAME', ''],
  ] as const)('round-trips %s with the value %j', (sort, value) => {
    expect(decodeListCursor(sort, encodeListCursor(sort, row(2_147_483_647, value)))).toEqual({
      id: 2_147_483_647,
      value,
    });
  });

  it('is null without a cursor', () => {
    expect(decodeListCursor('NAME', null)).toBeNull();
    expect(decodeListCursor('NEWEST', undefined)).toBeNull();
  });

  it.each([
    ['a cursor from another sort order', 'OWN_RATING', encodeListCursor('NAME', row(1, 'A'))],
    ['a sorted cursor with NEWEST', 'NEWEST', encodeListCursor('NAME', row(1, 'A'))],
    ['an id cursor with NAME', 'NAME', encodeIdCursor(1)],
    ['an offset cursor from the wine search', 'NAME', cursor('offset:24')],
    ['not base64 at all', 'COMMUNITY_RATING', 'not-a-cursor'],
    ['a rating that is not a number', 'OWN_RATING', cursor('sort:OWN_RATING:1:4; DROP')],
    [
      'a rating with too many decimals',
      'COMMUNITY_RATING',
      cursor('sort:COMMUNITY_RATING:1:4.555'),
    ],
    ['id 0', 'NAME', cursor('sort:NAME:0:A')],
    ['an id above the largest database integer', 'NAME', cursor('sort:NAME:2147483648:A')],
    ['a name longer than any wine name', 'NAME', cursor(`sort:NAME:1:${'a'.repeat(1001)}`)],
    ['a name with a zero byte', 'NAME', cursor('sort:NAME:1:A\0B')],
  ] as const)('rejects %s with BAD_USER_INPUT', (_name, sort, text) => {
    expect(() => decodeListCursor(sort, text)).toThrow(badInput);
  });
});
