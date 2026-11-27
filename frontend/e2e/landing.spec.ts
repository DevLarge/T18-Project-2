import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openMenuIfCollapsed, stubGraphQL } from './support/graphql';

/*
 * E2E tests for the landing page. Run against `vite preview` (see playwright.config.ts).
 * The GraphQL response is stubbed, so the tests do not need a running backend.
 */
const wines = Array.from({ length: 6 }, (_, i) => ({
  __typename: 'Wine',
  id: String(i + 1),
  name: `Testvin ${i + 1}`,
  type: 'Red',
  grapes: ['Pinot Noir'],
  country: 'France',
  countryCode: 'FR',
  wineryName: 'Testprodusent',
  communityRating: 4.5,
  communityRatingCount: 10,
  myLists: [],
}));

const landingResponse = {
  data: {
    topRated: {
      __typename: 'WineConnection',
      totalCount: 100,
      edges: wines.map((node) => ({ __typename: 'WineEdge', node })),
    },
    filterOptions: {
      __typename: 'FilterOptions',
      types: [{ __typename: 'FilterOption', value: 'Red', count: 100 }],
      countries: [{ __typename: 'FilterOption', value: 'FR' }],
    },
    recentReviews: [],
  },
};

test.describe('Forsiden', () => {
  let operations: string[] = [];

  test.beforeEach(async ({ page }) => {
    operations = await stubGraphQL(page, { Landing: () => landingResponse });
    await page.goto('./');
  });

  test('henter alt innholdet på forsiden i én GraphQL-forespørsel', async ({ page }) => {
    await expect(
      page.getByRole('region', { name: 'Best vurdert' }).getByRole('article'),
    ).toHaveCount(6);
    // `Me` (who is logged in) is shared by every page and cached, so it is not counted as
    // part of the landing page. Everything the page shows comes from one `Landing` query.
    expect(operations.filter((name) => name !== 'Me')).toEqual(['Landing']);
    expect(operations.filter((name) => name === 'Me')).toHaveLength(1);
  });

  test('viser «Logg inn» i menyen når ingen er logget inn', async ({ page }) => {
    await openMenuIfCollapsed(page);
    await expect(
      page.getByRole('navigation', { name: 'Hovedmeny' }).getByRole('link', { name: 'Logg inn' }),
    ).toBeVisible();
  });

  test('forklarer hva siden er og har riktig tittel', async ({ page }) => {
    await expect(page).toHaveTitle(/Kork & Krone/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Finn vinen medstudentene dine faktisk liker',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'nb');
  });

  test('søk fra forsiden lander på søkesiden med søkeordet i URL-en', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Hva har du lyst til å smake?' }).fill('riesling');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/sok\?q=riesling$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });

  test('kan brukes med bare tastatur: hopp-lenke og søk', async ({ page }) => {
    const skipLink = page.getByRole('link', { name: 'Hopp til hovedinnhold' });
    await expect(skipLink).toBeAttached(); // Tab before React has rendered would do nothing.
    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();
  });

  test('har ingen axe-brudd (WCAG 2.1 AA)', async ({ page }) => {
    await expect(
      page.getByRole('region', { name: 'Best vurdert' }).getByRole('article'),
    ).toHaveCount(6);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test('har ingen horisontal scroll ved 320 px (WCAG 1.4.10)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
    // Also catches content clipped by overflow: hidden (scrollWidth does not see it).
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('main h1, main p, main input, main a')]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        .filter((el) => !el.closest('[data-scroll-x]')) // the category list scrolls on purpose
        .map((el) => el.textContent?.slice(0, 30)),
    );
    expect(clipped).toEqual([]);
  });
});

test.describe('Forsiden som innlogget', () => {
  test('viser brukernavnet i menyen', async ({ page }) => {
    await stubGraphQL(page, {
      Landing: () => landingResponse,
      Me: () => ({
        data: {
          me: {
            __typename: 'User',
            id: '1',
            username: 'kari',
            createdAt: '2026-11-16T12:00:00.000Z',
          },
        },
      }),
    });
    await page.goto('./');

    await openMenuIfCollapsed(page);
    await expect(
      page.getByRole('navigation', { name: 'Hovedmeny' }).getByRole('link', { name: 'kari' }),
    ).toHaveAttribute('href', /\/konto$/);
  });
});
