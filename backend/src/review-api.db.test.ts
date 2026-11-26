// API tests for reviews: real GraphQL requests through Apollo Server against the test database,
// with a fake browser per user that keeps the session cookie.
// Skipped unless TEST_DATABASE_URL is set. vitest.config.ts then points DATABASE_URL, and so
// the pool in db.ts, at the test database. See "Database tests" in docs/api.md.
import { ApolloServer } from '@apollo/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuthContext } from './auth/auth-context';
import { createAuthService, type AuthService } from './auth/auth-service';
import type { CookieJar } from './auth/cookies';
import { authResolvers } from './auth/resolvers';
import { authTypeDefs } from './auth/schema';
import { createPgUserStore } from './auth/user-store';
import type { Context } from './context';
import { pool } from './db';
import { createLoaders } from './loaders';
import { resolvers } from './resolvers';
import { typeDefs } from './schema';

const url = process.env.TEST_DATABASE_URL;

const SAVE = `mutation Save($input: ReviewInput!) { saveReview(input: $input) { id rating comment author } }`;
const DELETE = `mutation Delete($wineId: ID!) { deleteReview(wineId: $wineId) }`;
const MINE = `query Mine($wineId: ID!) { myReview(wineId: $wineId) { id rating comment author } }`;
const MY_REVIEWS = `query MyReviews($first: Int, $after: String, $order: ReviewOrder, $search: String) {
    me { reviews(first: $first, after: $after, order: $order, search: $search) {
        totalCount
        edges { node { rating wine { id } } }
        pageInfo { hasNextPage endCursor }
    } }
}`;
const WINE = `query Wine($id: ID!) {
    wine(id: $id) { studentRating { average count } reviews(first: 10) { rating author } }
}`;

describe.skipIf(!url)('reviews API (PostgreSQL)', () => {
  const service: AuthService = createAuthService(createPgUserStore(pool), {
    scryptParams: { N: 1024, r: 8, p: 1 },
  });
  const server = new ApolloServer<Context>({
    typeDefs: [typeDefs, authTypeDefs],
    resolvers: [resolvers, authResolvers],
  });

  // A wine of our own with an id far above the X-Wines ids, so the tests never touch real data.
  const wineId = String(900_000_000 + Math.floor(Math.random() * 1_000_000));
  const otherWineId = String(Number(wineId) + 1);
  // A name with accents, for the search.
  const accentWineId = String(Number(wineId) + 2);
  const userIds: number[] = [];
  const studentIds: number[] = [];

  beforeAll(async () => {
    await pool.query(
      `INSERT INTO wine (id, name, type, search_text)
            VALUES ($1, 'Testvin', 'Red', 'testvin'), ($2, 'Testvin 2', 'White', 'testvin 2'),
                ($3, 'Château Rosé', 'Rosé', 'chateau rose')`,
      [wineId, otherWineId, accentWineId],
    );
  });

  // Reviews go with the wine and the users (ON DELETE CASCADE).
  afterAll(async () => {
    await pool.query('DELETE FROM wine WHERE id = ANY($1)', [[wineId, otherWineId, accentWineId]]);
    await pool.query('DELETE FROM app_user WHERE id = ANY($1)', [userIds]);
    await pool.query('DELETE FROM student WHERE id = ANY($1)', [studentIds]);
    await pool.end();
  });

  /** A browser that keeps the session cookie, like a real one. Without `as`, nobody is logged in. */
  async function createBrowser(as?: string) {
    let cookie: string | undefined;
    const jar: CookieJar = {
      setSession: (token) => (cookie = token),
      clearSession: () => (cookie = undefined),
    };

    if (as) {
      const username = `t_${as}_${Math.random().toString(36).slice(2, 10)}`;
      const { user, session } = await service.register({ username, password: 'langt-nok-passord' });
      userIds.push(user.id);
      cookie = session.token;
    }

    async function request(query: string, variables?: Record<string, unknown>) {
      const response = await server.executeOperation(
        { query, variables },
        {
          contextValue: { loaders: createLoaders(), auth: createAuthContext(service, cookie, jar) },
        },
      );
      if (response.body.kind !== 'single') throw new Error('Expected a single result');
      return response.body.singleResult;
    }

    return { request };
  }

  const codeOf = (result: { errors?: readonly { extensions?: Record<string, unknown> }[] }) =>
    result.errors?.[0]?.extensions?.code;

  const save = (rating: number, comment?: string) => ({ input: { wineId, rating, comment } });

  it('a visitor cannot save or delete a review, and has no review of their own', async () => {
    const visitor = await createBrowser();
    expect(codeOf(await visitor.request(SAVE, save(4)))).toBe('UNAUTHENTICATED');
    expect(codeOf(await visitor.request(DELETE, { wineId }))).toBe('UNAUTHENTICATED');
    expect((await visitor.request(MINE, { wineId })).data).toEqual({ myReview: null });
  });

  it('saves a review with the username as the author, and updates it on the next save', async () => {
    const kari = await createBrowser('kari');
    const first = await kari.request(SAVE, save(4, 'Fin'));
    const { author } = first.data?.saveReview as { author: string };
    expect(author).toMatch(/^t_kari_/);

    const second = await kari.request(SAVE, save(2.5, 'Endret mening'));
    expect(second.data?.saveReview).toMatchObject({ rating: 2.5, comment: 'Endret mening' });
    expect((second.data?.saveReview as { id: string }).id).toBe(
      (first.data?.saveReview as { id: string }).id,
    );

    const mine = await kari.request(MINE, { wineId });
    expect(mine.data?.myReview).toMatchObject({ rating: 2.5, author });
  });

  it('keeps users apart: nobody sees or deletes the review of another user', async () => {
    const ola = await createBrowser('ola');
    const per = await createBrowser('per');
    await ola.request(SAVE, save(5));

    expect((await per.request(MINE, { wineId })).data).toEqual({ myReview: null });
    expect((await per.request(DELETE, { wineId })).data).toEqual({ deleteReview: false });
    expect((await ola.request(MINE, { wineId })).data?.myReview).toMatchObject({ rating: 5 });
  });

  it('counts the review in the wine average at once, and removes it again on delete', async () => {
    const anne = await createBrowser('anne');
    const before = await anne.request(WINE, { id: wineId });
    const countBefore = (before.data?.wine as { studentRating: { count: number } }).studentRating
      .count;

    await anne.request(SAVE, save(3));
    const after = await anne.request(WINE, { id: wineId });
    expect((after.data?.wine as { studentRating: { count: number } }).studentRating.count).toBe(
      countBefore + 1,
    );

    expect((await anne.request(DELETE, { wineId })).data).toEqual({ deleteReview: true });
    const deleted = await anne.request(WINE, { id: wineId });
    expect((deleted.data?.wine as { studentRating: { count: number } }).studentRating.count).toBe(
      countBefore,
    );
  });

  it('shows old anonymous reviews without an author', async () => {
    const student = await pool.query<{ id: number }>(
      'INSERT INTO student (user_id) VALUES (gen_random_uuid()) RETURNING id',
    );
    studentIds.push(student.rows[0].id);
    await pool.query('INSERT INTO review (wine_id, student_id, rating) VALUES ($1, $2, 1.5)', [
      wineId,
      student.rows[0].id,
    ]);

    const visitor = await createBrowser();
    const result = await visitor.request(WINE, { id: wineId });
    const reviews = (result.data?.wine as { reviews: { rating: number; author: string | null }[] })
      .reviews;
    expect(reviews).toContainEqual({ rating: 1.5, author: null });
  });

  it('rejects a wine that does not exist and an invalid rating', async () => {
    const kim = await createBrowser('kim');
    expect(codeOf(await kim.request(SAVE, { input: { wineId: '1999999999', rating: 4 } }))).toBe(
      'BAD_USER_INPUT',
    );
    expect(codeOf(await kim.request(SAVE, save(4.25)))).toBe('BAD_USER_INPUT');
  });

  describe('User.reviews', () => {
    type Page = {
      totalCount: number;
      edges: { node: { rating: number; wine: { id: string } } }[];
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
    };
    const pageOf = (result: { data?: Record<string, unknown> | null }) =>
      (result.data?.me as { reviews: Page }).reviews;

    it('is empty for a user without reviews', async () => {
      const lise = await createBrowser('lise');
      expect(pageOf(await lise.request(MY_REVIEWS))).toEqual({
        totalCount: 0,
        edges: [],
        pageInfo: { hasNextPage: false, endCursor: null },
      });
    });

    it('lists only the reviews of this user, newest first, one page at a time', async () => {
      const tor = await createBrowser('tor');
      const other = await createBrowser('other');
      await tor.request(SAVE, save(4));
      await tor.request(SAVE, { input: { wineId: otherWineId, rating: 2 } });
      await other.request(SAVE, save(1));

      const first = pageOf(await tor.request(MY_REVIEWS, { first: 1 }));
      expect(first.totalCount).toBe(2);
      expect(first.edges.map((edge) => edge.node)).toEqual([
        { rating: 2, wine: { id: otherWineId } },
      ]);
      expect(first.pageInfo.hasNextPage).toBe(true);

      const second = pageOf(
        await tor.request(MY_REVIEWS, { first: 1, after: first.pageInfo.endCursor }),
      );
      expect(second.edges.map((edge) => edge.node)).toEqual([{ rating: 4, wine: { id: wineId } }]);
      expect(second.pageInfo.hasNextPage).toBe(false);
    });

    it('neither skips nor repeats a review that is edited while paging', async () => {
      const siv = await createBrowser('siv');
      await siv.request(SAVE, save(4));
      await siv.request(SAVE, { input: { wineId: otherWineId, rating: 2 } });

      const first = pageOf(await siv.request(MY_REVIEWS, { first: 1 }));
      expect(first.edges.map((edge) => edge.node.wine.id)).toEqual([otherWineId]);

      // The older review is edited before the next page. Sorted by updated_at, it would jump
      // to the top and never show up on the next page.
      await siv.request(SAVE, save(5));

      const second = pageOf(
        await siv.request(MY_REVIEWS, { first: 1, after: first.pageInfo.endCursor }),
      );
      expect(second.edges.map((edge) => edge.node)).toEqual([{ rating: 5, wine: { id: wineId } }]);
    });

    it('lists the oldest first with order: OLDEST, one page at a time, without skipping', async () => {
      const eva = await createBrowser('eva');
      await eva.request(SAVE, save(4));
      await eva.request(SAVE, { input: { wineId: otherWineId, rating: 2 } });

      const first = pageOf(await eva.request(MY_REVIEWS, { first: 1, order: 'OLDEST' }));
      expect(first.totalCount).toBe(2);
      expect(first.edges.map((edge) => edge.node)).toEqual([{ rating: 4, wine: { id: wineId } }]);
      expect(first.pageInfo.hasNextPage).toBe(true);

      // Editing the review already shown neither moves it nor repeats it on the next page.
      await eva.request(SAVE, save(5));

      const second = pageOf(
        await eva.request(MY_REVIEWS, {
          first: 1,
          after: first.pageInfo.endCursor,
          order: 'OLDEST',
        }),
      );
      expect(second.edges.map((edge) => edge.node)).toEqual([
        { rating: 2, wine: { id: otherWineId } },
      ]);
      expect(second.pageInfo.hasNextPage).toBe(false);
    });

    it('lists the newest first when the order is NEWEST or left out', async () => {
      const ole = await createBrowser('ole');
      await ole.request(SAVE, save(4));
      await ole.request(SAVE, { input: { wineId: otherWineId, rating: 2 } });

      for (const order of [undefined, 'NEWEST']) {
        const page = pageOf(await ole.request(MY_REVIEWS, { order }));
        expect(page.edges.map((edge) => edge.node.wine.id)).toEqual([otherWineId, wineId]);
      }
    });

    it('rejects an order that does not exist', async () => {
      const per = await createBrowser('per');
      expect(codeOf(await per.request(MY_REVIEWS, { order: 'BEST' }))).toBe('BAD_USER_INPUT');
    });

    describe('with a search', () => {
      /** Three reviews by a new user, oldest first: one per wine, two with a comment. */
      async function threeReviews(as: string) {
        const browser = await createBrowser(as);
        await browser.request(SAVE, save(4, 'Fyldig og rund, perfekt til LAM.'));
        await browser.request(SAVE, {
          input: { wineId: otherWineId, rating: 3, comment: '100% verdt det, til fisk' },
        });
        await browser.request(SAVE, { input: { wineId: accentWineId, rating: 5 } });
        return browser;
      }
      const wineIdsOf = (page: Page) => page.edges.map((edge) => edge.node.wine.id);

      it('finds a review by a word in its comment, ignoring case', async () => {
        const kim = await threeReviews('kim');
        const page = pageOf(await kim.request(MY_REVIEWS, { search: 'lam' }));
        expect(wineIdsOf(page)).toEqual([wineId]);
        expect(page.totalCount).toBe(1);
      });

      it('finds a review by the wine name, ignoring accents both ways', async () => {
        const liv = await threeReviews('liv');
        for (const search of ['chateau rose', 'CHÂTEAU', 'rosé']) {
          expect(wineIdsOf(pageOf(await liv.request(MY_REVIEWS, { search })))).toEqual([
            accentWineId,
          ]);
        }
      });

      it('needs every word, in the name or the comment, in any order', async () => {
        const mia = await threeReviews('mia');
        const ids = async (search: string) =>
          wineIdsOf(pageOf(await mia.request(MY_REVIEWS, { search })));

        expect(await ids('rund fyldig')).toEqual([wineId]);
        // One word in the name («Testvin 2»), one in the comment.
        expect(await ids('testvin fisk')).toEqual([otherWineId]);
        expect(await ids('lam fisk')).toEqual([]);
        // Both «til» comments, newest first.
        expect(await ids('til')).toEqual([otherWineId, wineId]);
      });

      it('matches % and _ literally', async () => {
        const nils = await threeReviews('nils');
        expect(wineIdsOf(pageOf(await nils.request(MY_REVIEWS, { search: '100%' })))).toEqual([
          otherWineId,
        ]);
        expect(pageOf(await nils.request(MY_REVIEWS, { search: '_' })).totalCount).toBe(0);
      });

      it('lists every review for a blank search', async () => {
        const oda = await threeReviews('oda');
        expect(pageOf(await oda.request(MY_REVIEWS, { search: '  ' })).totalCount).toBe(3);
      });

      it('never finds the reviews of another user', async () => {
        await threeReviews('pia');
        const rolf = await createBrowser('rolf');
        await rolf.request(SAVE, { input: { wineId: otherWineId, rating: 2 } });

        const page = pageOf(await rolf.request(MY_REVIEWS, { search: 'lam' }));
        expect(page).toEqual({
          totalCount: 0,
          edges: [],
          pageInfo: { hasNextPage: false, endCursor: null },
        });
      });

      it('pages through the hits in both orders, and counts only hits', async () => {
        const sol = await threeReviews('sol');

        for (const [order, expected] of [
          ['NEWEST', [otherWineId, wineId]],
          ['OLDEST', [wineId, otherWineId]],
        ] as const) {
          const first = pageOf(await sol.request(MY_REVIEWS, { search: 'til', order, first: 1 }));
          expect(first.totalCount).toBe(2);
          expect(first.pageInfo.hasNextPage).toBe(true);
          const second = pageOf(
            await sol.request(MY_REVIEWS, {
              search: 'til',
              order,
              first: 1,
              after: first.pageInfo.endCursor,
            }),
          );
          expect([...wineIdsOf(first), ...wineIdsOf(second)]).toEqual(expected);
          expect(second.pageInfo.hasNextPage).toBe(false);
        }
      });
    });

    it('rejects a cursor that was not made by the API', async () => {
      const ina = await createBrowser('ina');
      expect(codeOf(await ina.request(MY_REVIEWS, { after: 'not-a-cursor' }))).toBe(
        'BAD_USER_INPUT',
      );
    });
  });
});
