// API tests for the wine lists against the test database.
// Skipped unless TEST_DATABASE_URL is set. See "Database tests" in docs/api.md.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { pool } from '../db';
import { codeOf, createTestApi, type GraphQLResult } from '../test/graphql-test-api';

const url = process.env.TEST_DATABASE_URL;

const SET = `mutation Set($wineId: ID!, $list: WineList!, $inList: Boolean!) {
    setWineInList(wineId: $wineId, list: $list, inList: $inList) { id myLists }
}`;
const MY_LISTS = `query MyLists($id: ID!) { wine(id: $id) { id myLists } }`;
const LIST = `query List(
    $list: WineList!
    $sort: WineListSort
    $minRating: Float
    $first: Int
    $after: String
) {
    me { wines(list: $list, sort: $sort, minRating: $minRating, first: $first, after: $after) {
        totalCount
        edges { node { id } }
        pageInfo { hasNextPage endCursor }
    } }
}`;

const SAVE_REVIEW = `mutation Save($input: ReviewInput!) {
    saveReview(input: $input) { id wine { id myLists } }
}`;
const DELETE_REVIEW = `mutation Delete($wineId: ID!) { deleteReview(wineId: $wineId) }`;

const SET_TOP = `mutation SetTop($wineIds: [ID!]!) { setTopFavourites(wineIds: $wineIds) { id topFavourites { id } } }`;
const TOP = `query Top { me { topFavourites { id } } }`;

type Page = {
  totalCount: number;
  edges: { node: { id: string } }[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
};

const listsOf = (result: GraphQLResult) =>
  (result.data?.setWineInList ?? result.data?.wine) as { myLists: string[] };
const pageOf = (result: GraphQLResult) => (result.data?.me as { wines: Page }).wines;
const idsOf = (page: Page) => page.edges.map((edge) => edge.node.id);
const topOf = (result: GraphQLResult) => {
  const user = (result.data?.setTopFavourites ?? result.data?.me) as {
    topFavourites: { id: string }[];
  };
  return user.topFavourites.map((wine) => wine.id);
};

describe.skipIf(!url)('wine lists API (PostgreSQL)', () => {
  const api = createTestApi({ firstId: 800_000_000 });
  afterAll(() => api.close());

  const set = (wineId: string, list: string, inList = true) => ({ wineId, list, inList });

  describe('without login', () => {
    it('cannot change a list, and has no lists of its own', async () => {
      const [wine] = await api.createWines(1);
      const visitor = await api.createBrowser();
      expect(codeOf(await visitor.request(SET, set(wine, 'FAVOURITE')))).toBe('UNAUTHENTICATED');
      expect(listsOf(await visitor.request(MY_LISTS, { id: wine })).myLists).toEqual([]);
    });
  });

  describe('setWineInList', () => {
    it('puts a wine on a list and takes it off again, and doing it twice changes nothing', async () => {
      const [wine] = await api.createWines(1);
      const kari = await api.createBrowser('kari');

      expect(listsOf(await kari.request(SET, set(wine, 'FAVOURITE'))).myLists).toEqual([
        'FAVOURITE',
      ]);
      expect(listsOf(await kari.request(SET, set(wine, 'FAVOURITE'))).myLists).toEqual([
        'FAVOURITE',
      ]);
      expect(pageOf(await kari.request(LIST, { list: 'FAVOURITE' })).totalCount).toBe(1);

      expect(listsOf(await kari.request(SET, set(wine, 'FAVOURITE', false))).myLists).toEqual([]);
      expect(listsOf(await kari.request(SET, set(wine, 'FAVOURITE', false))).myLists).toEqual([]);
    });

    it('lets a wine be on several lists, in a fixed order', async () => {
      const [wine] = await api.createWines(1);
      const ola = await api.createBrowser('ola');
      await ola.request(SET, set(wine, 'TRIED'));
      const result = await ola.request(SET, set(wine, 'FAVOURITE'));
      expect(listsOf(result).myLists).toEqual(['FAVOURITE', 'TRIED']);
    });

    it('takes a wine off «Vil prøve» when it goes on «Har prøvd»', async () => {
      const [wine] = await api.createWines(1);
      const per = await api.createBrowser('per');
      await per.request(SET, set(wine, 'WANT_TO_TRY'));

      const result = await per.request(SET, set(wine, 'TRIED'));

      expect(listsOf(result).myLists).toEqual(['TRIED']);
      expect(pageOf(await per.request(LIST, { list: 'WANT_TO_TRY' })).totalCount).toBe(0);
    });

    it('lets a tried wine go back on «Vil prøve», so it is on both lists', async () => {
      // A choice, not an accident: the user may want to taste it again. Only «Har prøvd»
      // moves a wine between the two lists, not «Vil prøve».
      const [wine] = await api.createWines(1);
      const eli = await api.createBrowser('eli');
      await eli.request(SET, set(wine, 'TRIED'));

      const result = await eli.request(SET, set(wine, 'WANT_TO_TRY'));

      expect(listsOf(result).myLists).toEqual(['WANT_TO_TRY', 'TRIED']);
    });

    it('keeps the lists of each user apart', async () => {
      const [wine] = await api.createWines(1);
      const anne = await api.createBrowser('anne');
      const tor = await api.createBrowser('tor');
      await anne.request(SET, set(wine, 'FAVOURITE'));

      expect(listsOf(await tor.request(MY_LISTS, { id: wine })).myLists).toEqual([]);
      expect(pageOf(await tor.request(LIST, { list: 'FAVOURITE' })).totalCount).toBe(0);
    });

    it('rejects a wine that does not exist, and an unknown list', async () => {
      const kim = await api.createBrowser('kim');
      expect(codeOf(await kim.request(SET, set('1999999999', 'FAVOURITE')))).toBe('BAD_USER_INPUT');
      expect(codeOf(await kim.request(SET, set('1', 'WISHLIST')))).toBe('BAD_USER_INPUT');
    });
  });

  describe('User.wines', () => {
    it('lists the newest first, one page at a time, without skipping when the list changes', async () => {
      const [a, b, c] = await api.createWines(3);
      const siv = await api.createBrowser('siv');
      for (const wine of [a, b, c]) await siv.request(SET, set(wine, 'WANT_TO_TRY'));

      const first = pageOf(await siv.request(LIST, { list: 'WANT_TO_TRY', first: 2 }));
      expect(first.totalCount).toBe(3);
      expect(idsOf(first)).toEqual([c, b]);
      expect(first.pageInfo.hasNextPage).toBe(true);

      // A wine shown on the first page is taken off before the next page. With an offset,
      // the next page would start one wine too late and skip «a».
      await siv.request(SET, set(c, 'WANT_TO_TRY', false));

      const second = pageOf(
        await siv.request(LIST, { list: 'WANT_TO_TRY', first: 2, after: first.pageInfo.endCursor }),
      );
      expect(idsOf(second)).toEqual([a]);
      expect(second.pageInfo.hasNextPage).toBe(false);
    });

    /** Every wine on a list in the given order, read one page of `first` at a time. */
    async function readAll(
      browser: {
        request: (query: string, variables?: Record<string, unknown>) => Promise<GraphQLResult>;
      },
      variables: { list: string; sort?: string; minRating?: number },
      first = 1,
    ) {
      const ids: string[] = [];
      let after: string | null = null;
      for (;;) {
        const result = await browser.request(LIST, { ...variables, first, after });
        expect(result.errors).toBeUndefined();
        const page = pageOf(result);
        ids.push(...idsOf(page));
        if (!page.pageInfo.hasNextPage) return { ids, totalCount: page.totalCount };
        after = page.pageInfo.endCursor;
      }
    }

    /**
     * Four favourites with names and shared ratings set on purpose, with two wines that are
     * equal on both. Sol has reviewed two of them, and Tom (another user) one of the others.
     */
    async function sortableList() {
      const [a, b, c, d] = await api.createWines(4);
      const sol = await api.createBrowser('sol');
      const tom = await api.createBrowser('tom');
      for (const wine of [a, b, c, d]) await sol.request(SET, set(wine, 'FAVOURITE'));
      const review = (wineId: string, rating: number) => ({ input: { wineId, rating } });
      await sol.request(SAVE_REVIEW, review(a, 5));
      await sol.request(SAVE_REVIEW, review(c, 4));
      await tom.request(SAVE_REVIEW, review(b, 5));
      // Set after the reviews, which recalculate the shared rating.
      for (const [id, name, rating] of [
        [a, 'Cava', 3],
        [b, 'Barolo', 4.5],
        [c, 'Amarone', null],
        [d, 'Barolo', 4.5],
      ] as const) {
        await pool.query('UPDATE wine SET name = $2, community_avg = $3 WHERE id = $1', [
          Number(id),
          name,
          rating,
        ]);
      }
      return { sol, wines: { a, b, c, d } };
    }

    it('sorts by newest, own rating, shared rating and name, with the newest first on a tie', async () => {
      const { sol, wines } = await sortableList();
      const { a, b, c, d } = wines;
      const expected = {
        NEWEST: [d, c, b, a],
        // Only Sol's own reviews count: Tom's 5 for «b» does not. Unreviewed wines come last.
        OWN_RATING: [a, c, d, b],
        // «b» and «d» are equal, so the newest added comes first. No rating comes last.
        COMMUNITY_RATING: [d, b, a, c],
        // The two «Barolo» are equal, so the newest added comes first.
        NAME: [c, d, b, a],
      };

      for (const [sort, order] of Object.entries(expected)) {
        // One wine per page uses a cursor after every wine; 50 gets the whole list at once.
        expect(await readAll(sol, { list: 'FAVOURITE', sort }, 1)).toEqual({
          ids: order,
          totalCount: 4,
        });
        expect(await readAll(sol, { list: 'FAVOURITE', sort }, 50)).toEqual({
          ids: order,
          totalCount: 4,
        });
      }
      // Without a sort, the list is newest first, as before.
      expect((await readAll(sol, { list: 'FAVOURITE' })).ids).toEqual(expected.NEWEST);
    });

    it('keeps only wines with at least minRating, also in totalCount, in any order', async () => {
      const { sol, wines } = await sortableList();
      const { a, b, d } = wines;

      expect(await readAll(sol, { list: 'FAVOURITE', minRating: 4 })).toEqual({
        ids: [d, b],
        totalCount: 2,
      });
      expect(await readAll(sol, { list: 'FAVOURITE', sort: 'NAME', minRating: 3 })).toEqual({
        ids: [d, b, a],
        totalCount: 3,
      });
      // Wines without a shared rating are left out, also with 0.
      expect((await readAll(sol, { list: 'FAVOURITE', minRating: 0 })).totalCount).toBe(3);

      for (const minRating of [-1, 5.5]) {
        expect(codeOf(await sol.request(LIST, { list: 'FAVOURITE', minRating }))).toBe(
          'BAD_USER_INPUT',
        );
      }
    });

    it('does not skip a wine when one is taken off the list while paging in a sorted order', async () => {
      const { sol, wines } = await sortableList();
      const { a, b, c, d } = wines;

      const first = pageOf(await sol.request(LIST, { list: 'FAVOURITE', sort: 'NAME', first: 2 }));
      expect(idsOf(first)).toEqual([c, d]);
      await sol.request(SET, set(d, 'FAVOURITE', false));

      const second = pageOf(
        await sol.request(LIST, {
          list: 'FAVOURITE',
          sort: 'NAME',
          first: 2,
          after: first.pageInfo.endCursor,
        }),
      );
      expect(idsOf(second)).toEqual([b, a]);
      expect(second.pageInfo.hasNextPage).toBe(false);
    });

    it('rejects a cursor from another sort order', async () => {
      const { sol } = await sortableList();
      const byName = pageOf(await sol.request(LIST, { list: 'FAVOURITE', sort: 'NAME', first: 1 }));

      for (const sort of ['OWN_RATING', 'NEWEST']) {
        const result = await sol.request(LIST, {
          list: 'FAVOURITE',
          sort,
          after: byName.pageInfo.endCursor,
        });
        expect(codeOf(result)).toBe('BAD_USER_INPUT');
      }
    });

    it('rejects a cursor that was not made by the API', async () => {
      const lise = await api.createBrowser('lise');
      expect(codeOf(await lise.request(LIST, { list: 'TRIED', after: 'not-a-cursor' }))).toBe(
        'BAD_USER_INPUT',
      );
    });
  });

  describe('Wine.myLists', () => {
    it('asks the database once for a whole page of wines', async () => {
      const wines = await api.createWines(3);
      const nina = await api.createBrowser('nina');
      for (const wine of wines) await nina.request(SET, set(wine, 'FAVOURITE'));

      // A real page, like the profile shows: all wines on it come from one query, so their
      // myLists are asked for at the same time, and DataLoader sends them as one query.
      const PAGE = `query { me { wines(list: FAVOURITE, first: 24) { edges { node { id myLists } } } } }`;
      const spy = vi.spyOn(pool, 'query');
      try {
        const page = pageOf(await nina.request(PAGE));
        expect(page.edges.map((edge) => edge.node)).toEqual(
          [...wines].reverse().map((id) => ({ id, myLists: ['FAVOURITE'] })),
        );
        // Only the loader's query: the page itself also reads user_wine, for the page and the count.
        const myListsQueries = spy.mock.calls.filter(([sql]) =>
          String(sql).includes('SELECT wine_id, list FROM user_wine'),
        );
        expect(myListsQueries).toHaveLength(1);
      } finally {
        spy.mockRestore();
      }
    });
  });

  describe('top favourites', () => {
    /** A logged-in user with `count` new wines, all on the favourites. */
    async function userWithFavourites(name: string, count: number) {
      const wines = await api.createWines(count);
      const browser = await api.createBrowser(name);
      for (const wine of wines) await browser.request(SET, set(wine, 'FAVOURITE'));
      return { browser, wines };
    }

    it('cannot be changed without login', async () => {
      const visitor = await api.createBrowser();
      expect(codeOf(await visitor.request(SET_TOP, { wineIds: [] }))).toBe('UNAUTHENTICATED');
    });

    it('keeps the order the user chose, and can be replaced and cleared', async () => {
      const { browser: eva, wines } = await userWithFavourites('eva', 5);
      const [a, b, c, d, e] = wines;

      expect(topOf(await eva.request(SET_TOP, { wineIds: [c, a, d, b] }))).toEqual([c, a, d, b]);
      expect(topOf(await eva.request(TOP))).toEqual([c, a, d, b]);

      expect(topOf(await eva.request(SET_TOP, { wineIds: [e, c] }))).toEqual([e, c]);
      expect(topOf(await eva.request(SET_TOP, { wineIds: [] }))).toEqual([]);
    });

    it('refuses more than four, a wine twice and wines that are not favourites, and keeps the old list', async () => {
      const { browser: jon, wines } = await userWithFavourites('jon', 5);
      const [a, b, c, d, e] = wines;
      const [tried] = await api.createWines(1);
      await jon.request(SET, set(tried, 'TRIED'));
      await jon.request(SET_TOP, { wineIds: [a, b] });

      for (const wineIds of [[a, b, c, d, e], [a, a], [a, tried], ['1999999999'], ['not-an-id']]) {
        expect(codeOf(await jon.request(SET_TOP, { wineIds }))).toBe('BAD_USER_INPUT');
      }
      expect(topOf(await jon.request(TOP))).toEqual([a, b]);
    });

    it('loses a wine that is taken off the favourites, and keeps the order of the rest', async () => {
      const { browser: mia, wines } = await userWithFavourites('mia', 3);
      const [a, b, c] = wines;
      await mia.request(SET_TOP, { wineIds: [a, b, c] });

      await mia.request(SET, set(b, 'FAVOURITE', false));

      expect(topOf(await mia.request(TOP))).toEqual([a, c]);
      // The free place can be used again.
      await mia.request(SET, set(b, 'FAVOURITE'));
      expect(topOf(await mia.request(SET_TOP, { wineIds: [b, a, c] }))).toEqual([b, a, c]);
    });

    it('keeps the lists of each user apart', async () => {
      const { browser: ida, wines } = await userWithFavourites('ida', 1);
      const { browser: leo } = await userWithFavourites('leo', 0);
      await ida.request(SET_TOP, { wineIds: wines });

      // Leo cannot use Ida's favourite, and does not see her top list as his own.
      expect(codeOf(await leo.request(SET_TOP, { wineIds: wines }))).toBe('BAD_USER_INPUT');
      expect(topOf(await leo.request(TOP))).toEqual([]);
      expect(topOf(await ida.request(TOP))).toEqual(wines);
    });

    it('handles two changes at the same time without an error, and ends with one of them', async () => {
      const { browser: ask, wines } = await userWithFavourites('ask', 4);
      const [a, b, c, d] = wines;

      const results = await Promise.all([
        ask.request(SET_TOP, { wineIds: [a, b, c, d] }),
        ask.request(SET_TOP, { wineIds: [d, c, b, a] }),
      ]);

      expect(results.map((result) => result.errors)).toEqual([undefined, undefined]);
      expect([
        [a, b, c, d],
        [d, c, b, a],
      ]).toContainEqual(topOf(await ask.request(TOP)));
    });

    it('is checked by the database as well: at most one wine per place, and only favourites', async () => {
      const { browser: ulf, wines } = await userWithFavourites('ulf', 2);
      const [a, b] = wines;
      await ulf.request(SET_TOP, { wineIds: [a] });
      const userId = (
        await pool.query<{ user_id: number }>(
          "SELECT user_id FROM user_wine WHERE wine_id = $1 AND list = 'FAVOURITE'",
          [Number(a)],
        )
      ).rows[0].user_id;

      const setTop = (list: string, wine: string, position: number) =>
        pool.query(
          `INSERT INTO user_wine (user_id, wine_id, list, top_position) VALUES ($1, $2, $3, $4)
                    ON CONFLICT ON CONSTRAINT user_wine_once DO UPDATE SET top_position = EXCLUDED.top_position`,
          [userId, Number(wine), list, position],
        );

      await expect(setTop('FAVOURITE', b, 1)).rejects.toMatchObject({
        code: '23505',
        constraint: 'user_wine_top',
      });
      await expect(setTop('TRIED', b, 2)).rejects.toMatchObject({
        code: '23514',
        constraint: 'user_wine_top_only_favourites',
      });
    });
  });

  describe('a saved review', () => {
    const review = (wineId: string, rating = 4) => ({
      input: { wineId, rating, comment: 'Smakte godt' },
    });

    it('puts the wine on «Har prøvd» and takes it off «Vil prøve»', async () => {
      const [wine] = await api.createWines(1);
      const rut = await api.createBrowser('rut');
      await rut.request(SET, set(wine, 'WANT_TO_TRY'));
      await rut.request(SET, set(wine, 'FAVOURITE'));

      const result = await rut.request(SAVE_REVIEW, review(wine));

      expect(result.errors).toBeUndefined();
      const saved = result.data?.saveReview as { wine: { myLists: string[] } };
      expect(saved.wine.myLists).toEqual(['FAVOURITE', 'TRIED']);
      expect(pageOf(await rut.request(LIST, { list: 'WANT_TO_TRY' })).totalCount).toBe(0);
    });

    it('keeps the wine once on «Har prøvd» when the review is edited, and there when it is deleted', async () => {
      const [wine] = await api.createWines(1);
      const bo = await api.createBrowser('bo');
      await bo.request(SAVE_REVIEW, review(wine, 3));
      await bo.request(SAVE_REVIEW, review(wine, 4.5));
      expect(pageOf(await bo.request(LIST, { list: 'TRIED' })).totalCount).toBe(1);

      expect((await bo.request(DELETE_REVIEW, { wineId: wine })).data).toEqual({
        deleteReview: true,
      });
      expect(listsOf(await bo.request(MY_LISTS, { id: wine })).myLists).toEqual(['TRIED']);
    });

    it('changes no list when the review is refused', async () => {
      const [wine] = await api.createWines(1);
      const vera = await api.createBrowser('vera');
      await vera.request(SET, set(wine, 'WANT_TO_TRY'));

      expect(codeOf(await vera.request(SAVE_REVIEW, review(wine, 7)))).toBe('BAD_USER_INPUT');
      expect(codeOf(await vera.request(SAVE_REVIEW, review('1999999999')))).toBe('BAD_USER_INPUT');

      expect(listsOf(await vera.request(MY_LISTS, { id: wine })).myLists).toEqual(['WANT_TO_TRY']);
      expect(pageOf(await vera.request(LIST, { list: 'TRIED' })).totalCount).toBe(0);
    });
  });
});
