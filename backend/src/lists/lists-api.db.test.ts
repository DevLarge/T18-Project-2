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
const LIST = `query List($list: WineList!, $first: Int, $after: String) {
    me { wines(list: $list, first: $first, after: $after) {
        totalCount
        edges { node { id } }
        pageInfo { hasNextPage endCursor }
    } }
}`;

type Page = { totalCount: number; edges: { node: { id: string } }[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };

const listsOf = (result: GraphQLResult) => (result.data?.setWineInList ?? result.data?.wine) as { myLists: string[] };
const pageOf = (result: GraphQLResult) => (result.data?.me as { wines: Page }).wines;
const idsOf = (page: Page) => page.edges.map((edge) => edge.node.id);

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

            expect(listsOf(await kari.request(SET, set(wine, 'FAVOURITE'))).myLists).toEqual(['FAVOURITE']);
            expect(listsOf(await kari.request(SET, set(wine, 'FAVOURITE'))).myLists).toEqual(['FAVOURITE']);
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

        it('rejects a cursor that was not made by the API', async () => {
            const lise = await api.createBrowser('lise');
            expect(codeOf(await lise.request(LIST, { list: 'TRIED', after: 'not-a-cursor' }))).toBe('BAD_USER_INPUT');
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
});
