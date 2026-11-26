import { expect, type Page } from '@playwright/test';
import { stubGraphQL } from './graphql';

/*
 * A small fake API for the e2e tests of the lists and «Min side». It remembers the user's lists,
 * the top 4 and whether anyone is logged in between requests, like the real API, so a test can
 * reload the page and see that the data comes from the server and not from the browser.
 */
export type ListName = 'FAVOURITE' | 'WANT_TO_TRY' | 'TRIED';
const ORDER: ListName[] = ['FAVOURITE', 'WANT_TO_TRY', 'TRIED'];

export const KARI = {
  __typename: 'User',
  id: '1',
  username: 'kari',
  createdAt: '2026-11-19T12:00:00Z',
};

const wineFields = (id: string) => ({
  __typename: 'Wine',
  id,
  name: `Rødvin ${id}`,
  type: 'Red',
  grapes: ['Merlot'],
  country: 'Italy',
  countryCode: 'IT',
  wineryName: 'Testprodusent',
  communityRating: 4,
  communityRatingCount: 10,
});

const details = {
  regionName: 'Toscana',
  website: null,
  elaborate: null,
  harmonize: [],
  abv: 13,
  body: null,
  acidity: null,
  vintages: [],
};

const connection = (nodes: object[], type = 'Wine') => ({
  __typename: `${type}Connection`,
  totalCount: nodes.length,
  edges: nodes.map((node, index) => ({ __typename: `${type}Edge`, cursor: String(index), node })),
  pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
});

const myReview = (wineId: string, givenAt: string, comment: string | null = null) => ({
  __typename: 'Review',
  id: `r${wineId}`,
  rating: 4,
  comment,
  createdAt: givenAt,
  updatedAt: givenAt,
  wine: { __typename: 'Wine', id: wineId, name: `Rødvin ${wineId}`, type: 'Red' },
});

/** Kari's reviews on «Mine dommer», newest first. */
const MY_REVIEWS = [
  myReview('2', '2026-11-20T12:00:00Z', 'Perfekt til lam'),
  myReview('1', '2026-11-18T12:00:00Z'),
];

/** A simple stand-in for the API's search: every word in the wine's name or the comment. */
const matches = (review: (typeof MY_REVIEWS)[number], search: string) =>
  search
    .toLowerCase()
    .split(' ')
    .every((word) => `${review.wine.name} ${review.comment ?? ''}`.toLowerCase().includes(word));

const emptyReviews = {
  __typename: 'ReviewConnection',
  totalCount: 0,
  edges: [],
  pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
};

const option = (value: string, count: number) => ({
  __typename: 'FilterOption',
  value,
  label: value,
  count,
});

const filterOptions = {
  __typename: 'FilterOptions',
  types: [option('Red', 3)],
  countries: [option('IT', 3)],
  grapes: [option('Merlot', 3)],
  harmonize: [option('Beef', 3)],
};

/** The answer the real API gives to a top 4 that breaks its rules. */
const badInput = (message: string) => ({
  errors: [{ message, extensions: { code: 'BAD_USER_INPUT' } }],
  data: null,
});

/**
 * Three wines. Each wine's lists are kept with when it was added to each list, so the lists show
 * the newest first. `loggedIn: false` starts as a visitor: `Login` logs Kari in and `Logout` out,
 * as the real API does with the session cookie. Returns the top 4 as the server has it.
 */
export async function fakeApi(page: Page, { loggedIn = true } = {}) {
  let me: typeof KARI | null = loggedIn ? KARI : null;
  const added = new Map<string, number>(); // `${wineId}:${list}` → when it was added
  let clock = 0;
  let top: string[] = [];
  const ids = ['1', '2', '3'];

  const listsOf = (wineId: string): ListName[] =>
    me ? ORDER.filter((list) => added.has(`${wineId}:${list}`)) : [];
  const wine = (wineId: string) => ({ ...wineFields(wineId), myLists: listsOf(wineId) });
  const newestOn = (list: ListName) =>
    ids
      .filter((id) => added.has(`${id}:${list}`))
      .sort((a, b) => (added.get(`${b}:${list}`) ?? 0) - (added.get(`${a}:${list}`) ?? 0));

  await stubGraphQL(page, {
    Me: () => ({ data: { me } }),
    Login: () => {
      me = KARI;
      return { data: { login: KARI } };
    },
    Logout: () => {
      me = null;
      return { data: { logout: true } };
    },
    SetTopFavourites: ({ wineIds }: { wineIds: string[] }) => {
      if (wineIds.length > 4) return badInput('The top list can hold at most 4 wines.');
      if (wineIds.some((id) => !added.has(`${id}:FAVOURITE`))) {
        return badInput('Only favourites can be in the top list.');
      }
      top = [...wineIds];
      return {
        data: { setTopFavourites: { ...KARI, topFavourites: top.map(wine) } },
      };
    },
    // Two fixed reviews for «Mine dommer», newest or oldest first.
    MyReviews: ({ order, search }: { order: 'NEWEST' | 'OLDEST'; search?: string }) => {
      const found = MY_REVIEWS.filter((review) => !search || matches(review, search));
      const reviews = order === 'OLDEST' ? [...found].reverse() : found;
      return { data: { me: me && { ...me, reviews: connection(reviews, 'Review') } } };
    },
    SearchWines: () => ({ data: { wines: connection(ids.map(wine)) } }),
    FilterOptions: () => ({ data: { filterOptions } }),
    Wine: ({ id }: { id: string }) => ({ data: { wine: { ...wine(id), ...details } } }),
    WineReviews: ({ id }: { id: string }) => ({
      data: {
        wine: {
          __typename: 'Wine',
          id,
          studentRating: { __typename: 'StudentRating', average: null, count: 0 },
          ratingDistribution: [],
          reviews: [],
        },
        myReview: null,
      },
    }),
    SetWineInList: ({
      wineId,
      list,
      inList,
    }: {
      wineId: string;
      list: ListName;
      inList: boolean;
    }) => {
      if (inList) {
        if (!added.has(`${wineId}:${list}`)) added.set(`${wineId}:${list}`, (clock += 1));
        if (list === 'TRIED') added.delete(`${wineId}:WANT_TO_TRY`);
      } else {
        added.delete(`${wineId}:${list}`);
        // A wine taken off the favourites leaves the top 4, as in the database.
        if (list === 'FAVOURITE') top = top.filter((id) => id !== wineId);
      }
      return {
        data: { setWineInList: { __typename: 'Wine', id: wineId, myLists: listsOf(wineId) } },
      };
    },
    // Of the orders, only the name is faked: the newest first, unless `sort: NAME`.
    MyWineList: ({ list, sort }: { list: ListName; sort?: string }) => {
      const wines = newestOn(list).map(wine);
      if (sort === 'NAME') wines.sort((a, b) => a.name.localeCompare(b.name, 'nb'));
      return { data: { me: me && { ...me, wines: connection(wines) } } };
    },
    MyProfile: ({ preview }: { preview: number }) => {
      const page = (list: ListName) => {
        const all = newestOn(list);
        return { ...connection(all.slice(0, preview).map(wine)), totalCount: all.length };
      };
      return {
        data: {
          me: me && {
            ...me,
            topFavourites: top.map(wine),
            favourites: page('FAVOURITE'),
            wantToTry: page('WANT_TO_TRY'),
            tried: page('TRIED'),
            reviews: emptyReviews,
          },
        },
      };
    },
  });

  return { top: () => [...top] };
}

/**
 * The header shows the username once the page knows who is logged in. Clicks wait for that.
 * On a narrow screen the link is in the closed menu, so hidden links count too.
 */
export const loggedIn = (page: Page) =>
  expect(page.getByRole('link', { name: 'kari', includeHidden: true })).toBeAttached();
