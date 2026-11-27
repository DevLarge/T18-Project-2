import { describe, expect, it } from 'vitest';
import {
  buildFilterOptionsQueries,
  buildWinesQuery,
  decodeCursor,
  encodeCursor,
  MAX_FACET_VALUES,
  MAX_PAGE_SIZE,
  MAX_SEARCH_WORDS,
  TOP_RATED_MIN_COUNT,
} from './wine-query';

describe('buildWinesQuery', () => {
  it('returns all wines sorted by top rating when there are no arguments', () => {
    const query = buildWinesQuery({});
    expect(query.listSql).not.toContain('WHERE');
    expect(query.listSql).toContain(
      `ORDER BY (community_count >= ${TOP_RATED_MIN_COUNT}) DESC, community_avg DESC NULLS LAST`,
    );
    expect(query.first).toBe(24);
    expect(query.offset).toBe(0);
  });

  it('puts wines with few ratings after the others in «Best vurdert», without hiding them', () => {
    const query = buildWinesQuery({ sort: 'TOP_RATED' });
    expect(query.listSql).toContain(`(community_count >= ${TOP_RATED_MIN_COUNT}) DESC`);
    // The limit only changes the order, never which wines match.
    expect(query.countSql).not.toContain('community_count');
    // The other sort orders are unchanged.
    expect(buildWinesQuery({ sort: 'MOST_RATED' }).listSql).not.toContain(
      `>= ${TOP_RATED_MIN_COUNT}`,
    );
  });

  it('never puts the search text in the SQL itself', () => {
    const query = buildWinesQuery({ search: "'; DROP TABLE wine; --" });
    expect(query.listSql).not.toContain('DROP TABLE');
    expect(query.countParams).toEqual(["%';%", '%drop%', '%table%', '%wine;%', '%--%']);
  });

  it('requires each word of the search, in any order', () => {
    const query = buildWinesQuery({ search: 'Noir  pinot' });
    expect(query.countSql).toContain('WHERE search_text ILIKE $1 AND search_text ILIKE $2');
    expect(query.countParams).toEqual(['%noir%', '%pinot%']);
  });

  it('uses a repeated word once', () => {
    expect(buildWinesQuery({ search: 'pinot Pinot' }).countParams).toEqual(['%pinot%']);
  });

  it('ignores a search with only spaces', () => {
    expect(buildWinesQuery({ search: '   ' }).countSql).not.toContain('WHERE');
  });

  it(`uses at most ${MAX_SEARCH_WORDS} words`, () => {
    const search = Array.from({ length: 30 }, (_, index) => `word${index}`).join(' ');
    expect(buildWinesQuery({ search }).countParams).toHaveLength(MAX_SEARCH_WORDS);
  });

  it('makes the search case and accent insensitive', () => {
    expect(buildWinesQuery({ search: '  ROSÉ ' }).listParams[0]).toBe('%rose%');
  });

  it('escapes % and _ in the search text', () => {
    expect(buildWinesQuery({ search: '100%_' }).listParams[0]).toBe('%100\\%\\_%');
  });

  it('combines search and filters with AND', () => {
    const query = buildWinesQuery({
      search: 'pinot',
      filter: { types: ['Red'], countryCodes: ['FR'], grapes: ['Pinot Noir'], minRating: 4 },
    });
    expect(query.countSql).toContain(
      'WHERE search_text ILIKE $1 AND type = ANY($2) AND country_code = ANY($3) AND grapes && $4::text[] AND community_avg >= $5',
    );
    expect(query.countParams).toEqual(['%pinot%', ['Red'], ['FR'], ['Pinot Noir'], 4]);
  });

  it('ignores empty filter lists', () => {
    expect(buildWinesQuery({ filter: { types: [], grapes: null } }).listSql).not.toContain('WHERE');
  });

  it('limits the page size', () => {
    expect(buildWinesQuery({ first: 1000 }).first).toBe(MAX_PAGE_SIZE);
    expect(buildWinesQuery({ first: 0 }).first).toBe(1);
  });

  it('fetches one extra row to know if there is a next page', () => {
    const query = buildWinesQuery({ first: 10, after: encodeCursor(20) });
    expect(query.listParams.slice(-2)).toEqual([11, 20]);
  });
});

describe('buildWinesQuery limits', () => {
  it('filters on food and on the lowest and highest alcohol level, also when it is 0', () => {
    const query = buildWinesQuery({ filter: { harmonize: ['Beef'], minAbv: 0, maxAbv: 14.5 } });
    expect(query.countSql).toContain('WHERE harmonize && $1::text[] AND abv >= $2 AND abv <= $3');
    expect(query.countParams).toEqual([['Beef'], 0, 14.5]);
  });

  it('keeps the page size between 1 and the largest allowed', () => {
    expect(buildWinesQuery({ first: 0 }).first).toBe(1);
    expect(buildWinesQuery({ first: 10_000 }).first).toBe(MAX_PAGE_SIZE);
  });

  it('refuses a sort order that is not on the list, so it never reaches the SQL', () => {
    expect(() => buildWinesQuery({ sort: 'id; DROP TABLE wine' as 'NAME_ASC' })).toThrow(
      'Invalid sort.',
    );
  });
});

describe('buildFilterOptionsQueries', () => {
  const args = {
    search: 'pinot',
    filter: {
      types: ['Red'],
      countryCodes: ['FR'],
      grapes: ['Merlot'],
      harmonize: ['Beef'],
      minRating: 4,
    },
  };

  it('counts all wines when there is no search or filter', () => {
    const { types } = buildFilterOptionsQueries({});
    expect(types.sql).not.toContain('WHERE');
    expect(types.params).toEqual([]);
  });

  it('leaves out its own filter, so the other values in the group still have a count', () => {
    const { types, countries, grapes, harmonize } = buildFilterOptionsQueries(args);
    expect(types.params).toEqual(['%pinot%', ['FR'], ['Merlot'], ['Beef'], 4]);
    expect(countries.params).toEqual(['%pinot%', ['Red'], ['Merlot'], ['Beef'], 4]);
    expect(grapes.params).toEqual(['%pinot%', ['Red'], ['FR'], ['Beef'], 4]);
    expect(harmonize.params).toEqual(['%pinot%', ['Red'], ['FR'], ['Merlot'], 4]);
  });

  it('keeps the search and the other filters', () => {
    const { types } = buildFilterOptionsQueries(args);
    expect(types.sql).toContain('search_text ILIKE $1');
    expect(types.sql).toContain('country_code = ANY($2)');
    expect(types.sql).not.toContain('type = ANY');
  });

  it('leaves out wines without a country', () => {
    expect(buildFilterOptionsQueries({}).countries.sql).toContain('WHERE country_code IS NOT NULL');
    expect(buildFilterOptionsQueries(args).countries.sql).toContain('AND country_code IS NOT NULL');
  });

  it('splits the lists of grapes and food into one row per value', () => {
    const { grapes, harmonize } = buildFilterOptionsQueries({});
    expect(grapes.sql).toContain('unnest(grapes)');
    expect(harmonize.sql).toContain('unnest(harmonize)');
  });

  it('limits the number of grapes and food values, since there can be thousands', () => {
    const { grapes, harmonize } = buildFilterOptionsQueries({});
    expect(grapes.sql).toContain(`LIMIT ${MAX_FACET_VALUES}`);
    expect(harmonize.sql).toContain(`LIMIT ${MAX_FACET_VALUES}`);
  });

  it('never puts the search text in the SQL itself', () => {
    const { grapes } = buildFilterOptionsQueries({ search: "'; DROP TABLE wine; --" });
    expect(grapes.sql).not.toContain('DROP TABLE');
  });
});

describe('cursor', () => {
  it('round-trips an offset', () => {
    expect(decodeCursor(encodeCursor(48))).toBe(48);
    expect(decodeCursor(null)).toBe(0);
  });

  it('rejects an invalid cursor', () => {
    expect(() => decodeCursor('not-a-cursor')).toThrow('Invalid cursor.');
  });

  it('rejects an offset too large for the database, instead of a server error', () => {
    const huge = Buffer.from(`offset:${'9'.repeat(25)}`).toString('base64');
    expect(() => decodeCursor(huge)).toThrow('Invalid cursor.');
    expect(() => decodeCursor(Buffer.from('offset:1000000001').toString('base64'))).toThrow(
      'Invalid cursor.',
    );
  });
});
