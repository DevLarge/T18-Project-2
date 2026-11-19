import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubGraphQL } from './support/graphql';

/*
 * E2E for the wine lists: the buttons on the wine cards and the wine page, the list pages,
 * login on the way, and the move of an old «Vil prøve» list from the browser.
 * Runs against `vite preview` with a small fake API that remembers the lists like the real one.
 */
type ListName = 'FAVOURITE' | 'WANT_TO_TRY' | 'TRIED';
const ORDER: ListName[] = ['FAVOURITE', 'WANT_TO_TRY', 'TRIED'];

const KARI = { __typename: 'User', id: '1', username: 'kari', createdAt: '2026-11-19T12:00:00Z' };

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

const connection = (nodes: object[]) => ({
  __typename: 'WineConnection',
  totalCount: nodes.length,
  edges: nodes.map((node, index) => ({ __typename: 'WineEdge', cursor: String(index), node })),
  pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
});

/**
 * A fake API with three wines. It keeps each wine's lists, and when it was added to each list,
 * so the lists show the newest first. `loggedIn: false` starts as a visitor, and
 * `Login` logs Kari in, as the real API does with the session cookie.
 */
async function fakeApi(page: Page, { loggedIn = true } = {}) {
  let me: typeof KARI | null = loggedIn ? KARI : null;
  const added = new Map<string, number>(); // `${wineId}:${list}` → when it was added
  let clock = 0;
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
    SearchWines: () => ({ data: { wines: connection(ids.map(wine)) } }),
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
      }
      return {
        data: { setWineInList: { __typename: 'Wine', id: wineId, myLists: listsOf(wineId) } },
      };
    },
    MyWineList: ({ list }: { list: ListName }) => ({
      data: { me: me && { ...me, wines: connection(newestOn(list).map(wine)) } },
    }),
    MyProfile: ({ preview }: { preview: number }) => {
      const page = (list: ListName) => {
        const all = newestOn(list);
        return { ...connection(all.slice(0, preview).map(wine)), totalCount: all.length };
      };
      return {
        data: {
          me: me && {
            ...me,
            topFavourites: [],
            favourites: page('FAVOURITE'),
            wantToTry: page('WANT_TO_TRY'),
            tried: page('TRIED'),
            reviews: {
              __typename: 'ReviewConnection',
              totalCount: 0,
              edges: [],
              pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
            },
          },
        },
      };
    },
  });
}

/** The header shows the username once the page knows who is logged in. Clicks wait for that. */
const loggedIn = (page: Page) => expect(page.getByRole('link', { name: 'kari' })).toBeAttached();
const myList = (page: Page) => page.getByRole('list', { name: 'Viner du vil prøve' });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
}

test.describe('Listene', () => {
  test('bokmerket på et kort legger vinen på «Vil prøve», og tar den av igjen', async ({
    page,
  }) => {
    await fakeApi(page);
    await page.goto('./sok');
    await loggedIn(page);

    // With the keyboard only.
    const bookmark = page.getByRole('button', { name: 'Vil prøve Rødvin 2' });
    await bookmark.focus();
    await page.keyboard.press('Enter');
    await expect(bookmark).toHaveAttribute('aria-pressed', 'true');

    // A new page load: the list comes from the API, not from this browser.
    await page.goto('./mine/vil-prove');
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 2']);
    await expectNoAxeViolations(page);

    const onMyPage = page.getByRole('button', { name: 'Vil prøve Rødvin 2' });
    await onMyPage.focus();
    await page.keyboard.press('Enter');

    await expect(page.getByText('Fjernet fra listen. Listen er tom.')).toBeAttached();
    await expect(page.getByRole('heading', { level: 1, name: 'Vil prøve' })).toBeFocused();
    await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
  });

  test('«Har prøvd» på vinsiden tar vinen av «Vil prøve»', async ({ page }) => {
    await fakeApi(page);
    await page.goto('./vin/1');
    await loggedIn(page);
    // exact: «Lignende viner» has cards with buttons like «Vil prøve Rødvin 2».
    const wantToTry = page.getByRole('button', { name: 'Vil prøve', exact: true });
    const tried = page.getByRole('button', { name: 'Har prøvd', exact: true });

    await wantToTry.click();
    await expect(wantToTry).toHaveAttribute('aria-pressed', 'true');
    await tried.click();

    await expect(tried).toHaveAttribute('aria-pressed', 'true');
    await expect(wantToTry).toHaveAttribute('aria-pressed', 'false');
    await page.goto('./mine/vil-prove');
    await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
  });

  test('en besøkende logger inn og kommer tilbake til søket', async ({ page }) => {
    await fakeApi(page, { loggedIn: false });
    await page.goto('./sok?q=rod');

    await page.getByRole('button', { name: 'Favoritt Rødvin 1' }).click();
    await expect(page).toHaveURL(/\/konto$/);
    await page.getByRole('textbox', { name: 'Brukernavn' }).fill('kari');
    await page.getByLabel('Passord').fill('langt-nok-passord');
    await page.getByRole('main').getByRole('button', { name: 'Logg inn' }).click();

    await expect(page).toHaveURL(/\/sok\?q=rod$/);
    await expect(page.getByRole('button', { name: 'Favoritt Rødvin 1' })).toBeVisible();
  });

  test('en «Vil prøve»-liste fra før innlogging flyttes til brukeren, én gang', async ({
    page,
  }) => {
    // The old list, oldest first, as the site stored it before login. Only on the first page
    // load: an init script runs again on every load, and would put the list back.
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('kk:wishlist', JSON.stringify(['2', '1']));
    });
    await fakeApi(page);
    await page.goto('./mine/vil-prove');

    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2']);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kk:wishlist'))).toBeNull();

    // A new page load imports nothing more: the list is the same.
    await page.reload();
    await expect(myList(page).getByRole('link')).toHaveText(['Rødvin 1', 'Rødvin 2']);
  });

  test('har ingen axe-brudd på en tom «Min side» og en tom liste', async ({ page }) => {
    await fakeApi(page);
    await page.goto('./mine');
    await expect(page.getByText(/Du har ikke lagret noen viner ennå/)).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto('./mine/har-provd');
    await expect(page.getByText(/Du har ikke merket noen viner som prøvd ennå/)).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
