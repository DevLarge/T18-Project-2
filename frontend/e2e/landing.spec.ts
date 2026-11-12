import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/*
 * E2E for forsiden. Kjøres mot `vite preview` (se playwright.config.ts).
 * GraphQL-svaret er stubbet, så testene ikke trenger en kjørende backend.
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
  let graphqlRequests = 0;

  test.beforeEach(async ({ page }) => {
    graphqlRequests = 0;
    await page.route('**/project2/graphql', (route) => {
      graphqlRequests += 1;
      return route.fulfill({ json: landingResponse });
    });
    await page.goto('./');
  });

  test('henter hele forsiden i én GraphQL-forespørsel', async ({ page }) => {
    await expect(
      page.getByRole('region', { name: 'Best vurdert' }).getByRole('article'),
    ).toHaveCount(6);
    expect(graphqlRequests).toBe(1);
  });

  test('forklarer hva siden er og har riktig tittel', async ({ page }) => {
    await expect(page).toHaveTitle(/Kork & Krone/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Finn vinen medstudentene dine faktisk liker',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'nb');
  });

  test('søk fra forsiden lander på søkesiden med søkeordet i URL-en', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Hva har du lyst til å smake?' }).fill('riesling');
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
    // Fanger også innhold som klippes av overflow: hidden (scrollWidth ser ikke det).
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('main h1, main p, main input, main a')]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        .filter((el) => !el.closest('[data-scroll-x]')) // kategorilisten scroller med vilje
        .map((el) => el.textContent?.slice(0, 30)),
    );
    expect(clipped).toEqual([]);
  });
});
