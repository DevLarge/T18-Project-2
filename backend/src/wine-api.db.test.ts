// API tests for the wine queries against the test database: search with pages, one wine,
// the filter counts and the newest reviews. The SQL itself is unit tested in wine-query.test.ts,
// and these tests check that the resolvers run it and shape the answer.
// Skipped unless TEST_DATABASE_URL is set. See "Database tests" in docs/api.md.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from './db';
import { createTestApi, type GraphQLResult } from './test/graphql-test-api';

const url = process.env.TEST_DATABASE_URL;

const WINES = `query Wines($search: String, $filter: WineFilter, $sort: WineSort, $first: Int, $after: String) {
    wines(search: $search, filter: $filter, sort: $sort, first: $first, after: $after) {
        totalCount
        edges { cursor node { id name type } }
        pageInfo { hasNextPage endCursor }
    }
}`;
const WINE = `query Wine($id: ID!) {
    wine(id: $id) { id name studentRating { average count } ratingDistribution { rating count } }
}`;
const FILTER_OPTIONS = `query Options($search: String, $filter: WineFilter) {
    filterOptions(search: $search, filter: $filter) {
        types { value label count }
        countries { value count }
        grapes { value count }
        harmonize { value count }
    }
}`;
const RECENT = `query Recent($first: Int) { recentReviews(first: $first) { rating comment wine { id } } }`;
const MINE = `query Mine($wineId: ID!) { myReview(wineId: $wineId) { rating } }`;
const SAVE = `mutation Save($input: ReviewInput!) { saveReview(input: $input) { id } }`;

type Page = {
  totalCount: number;
  edges: { cursor: string; node: { id: string; name: string; type: string } }[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
};
type Option = { value: string; count: number };

const pageOf = (result: GraphQLResult) => result.data?.wines as Page;
const idsOf = (page: Page) => page.edges.map((edge) => edge.node.id);

describe.skipIf(!url)('wine queries API (PostgreSQL)', () => {
  const api = createTestApi({ firstId: 600_000_000 });
  afterAll(() => api.close());

  // A word only these wines have, so the searches below never see other tests' wines.
  const word = `zq${Math.random().toString(36).slice(2, 12)}`;
  let wines: string[] = [];

  beforeAll(async () => {
    wines = await api.createWines(3);
    await pool.query(
      `UPDATE wine SET search_text = search_text || ' ' || $2 WHERE id = ANY($1::integer[])`,
      [wines.map(Number), word],
    );
    // One white wine, so the filter and its counts have something to tell apart.
    await pool.query(`UPDATE wine SET type = 'White' WHERE id = $1`, [Number(wines[2])]);
  });

  describe('wines', () => {
    it('finds the wines that match the search, with the total across all pages', async () => {
      const visitor = await api.createBrowser();
      const page = pageOf(await visitor.request(WINES, { search: word, sort: 'NAME_ASC' }));

      expect(page.totalCount).toBe(3);
      expect(idsOf(page)).toEqual(wines);
      expect(page.pageInfo.hasNextPage).toBe(false);
    });

    it('gives the next page from the cursor of the last wine, with no wine twice', async () => {
      const visitor = await api.createBrowser();
      const search = { search: word, sort: 'NAME_ASC', first: 2 };

      const first = pageOf(await visitor.request(WINES, search));
      expect(idsOf(first)).toEqual(wines.slice(0, 2));
      expect(first.totalCount).toBe(3);
      expect(first.pageInfo.hasNextPage).toBe(true);
      expect(first.pageInfo.endCursor).toBe(first.edges[1].cursor);

      const second = pageOf(
        await visitor.request(WINES, { ...search, after: first.pageInfo.endCursor }),
      );
      expect(idsOf(second)).toEqual(wines.slice(2));
      expect(second.pageInfo.hasNextPage).toBe(false);
    });

    it('filters on the whole result, not on one page', async () => {
      const visitor = await api.createBrowser();
      const page = pageOf(
        await visitor.request(WINES, { search: word, filter: { types: ['White'] }, first: 1 }),
      );

      expect(page.totalCount).toBe(1);
      expect(idsOf(page)).toEqual([wines[2]]);
    });

    it('answers with an empty page when nothing matches', async () => {
      const visitor = await api.createBrowser();
      const page = pageOf(await visitor.request(WINES, { search: `${word}-finnesikke` }));

      expect(page).toEqual({
        totalCount: 0,
        edges: [],
        pageInfo: { hasNextPage: false, endCursor: null },
      });
    });
  });

  describe('wine', () => {
    it('gives one wine, with no student rating before anyone has reviewed it', async () => {
      const visitor = await api.createBrowser();
      const result = await visitor.request(WINE, { id: wines[0] });

      expect(result.errors).toBeUndefined();
      expect(result.data?.wine).toEqual({
        id: wines[0],
        name: `Testvin ${wines[0]}`,
        studentRating: { average: null, count: 0 },
        ratingDistribution: [],
      });
    });

    it('is null for an id that is not a number, and for a wine that does not exist', async () => {
      const visitor = await api.createBrowser();

      expect((await visitor.request(WINE, { id: 'ikke-et-tall' })).data?.wine).toBeNull();
      expect((await visitor.request(WINE, { id: '1.5' })).data?.wine).toBeNull();
      expect((await visitor.request(WINE, { id: '599999999' })).data?.wine).toBeNull();
    });
  });

  describe('filterOptions', () => {
    it('counts the wines in each type for the search', async () => {
      const visitor = await api.createBrowser();
      const result = await visitor.request(FILTER_OPTIONS, { search: word });
      const options = result.data?.filterOptions as Record<string, Option[]>;
      const count = (type: string) => options.types.find((o) => o.value === type)?.count;

      expect(result.errors).toBeUndefined();
      expect(count('Red')).toBe(2);
      expect(count('White')).toBe(1);
      // The test wines have no country, grapes or food, so these groups are empty for the search.
      expect(options.countries).toEqual([]);
      expect(options.grapes).toEqual([]);
      expect(options.harmonize).toEqual([]);
    });

    it('keeps the other types in the list when one type is chosen', async () => {
      const visitor = await api.createBrowser();
      const result = await visitor.request(FILTER_OPTIONS, {
        search: word,
        filter: { types: ['White'] },
      });
      const types = (result.data?.filterOptions as Record<string, Option[]>).types;

      // A group's counts follow the search and the other groups, not its own choice.
      expect(types.find((o) => o.value === 'Red')?.count).toBe(2);
      expect(types.find((o) => o.value === 'White')?.count).toBe(1);
    });
  });

  describe('reviews on the wine queries', () => {
    it('shows a new review in the newest reviews, the average and the distribution', async () => {
      const kari = await api.createBrowser('kari');
      const input = { wineId: wines[1], rating: 4.5, comment: `Fin ${word}` };
      expect((await kari.request(SAVE, { input })).errors).toBeUndefined();

      const recent = (await kari.request(RECENT, { first: 50 })).data?.recentReviews as {
        rating: number;
        comment: string;
        wine: { id: string };
      }[];
      expect(recent).toContainEqual({
        rating: 4.5,
        comment: input.comment,
        wine: { id: wines[1] },
      });

      const wine = (await kari.request(WINE, { id: wines[1] })).data?.wine as {
        studentRating: { average: number; count: number };
        ratingDistribution: { rating: number; count: number }[];
      };
      expect(wine.studentRating).toEqual({ average: 4.5, count: 1 });
      expect(wine.ratingDistribution).toEqual([{ rating: 4.5, count: 1 }]);
    });

    it('never gives more of the newest reviews than asked for, and at least one', async () => {
      const visitor = await api.createBrowser();

      expect((await visitor.request(RECENT, { first: 1 })).data?.recentReviews).toHaveLength(1);
      // 0 is raised to 1, so the frontend can never ask for an empty list by mistake.
      expect((await visitor.request(RECENT, { first: 0 })).data?.recentReviews).toHaveLength(1);
    });

    it('has no review of my own when I am logged out', async () => {
      const visitor = await api.createBrowser();
      const result = await visitor.request(MINE, { wineId: wines[1] });

      expect(result.errors).toBeUndefined();
      expect(result.data?.myReview).toBeNull();
    });
  });
});
