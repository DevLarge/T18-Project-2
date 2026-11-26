import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubGraphQL } from './support/graphql';

/*
 * E2E for the search suggestions on the landing page. Runs against `vite preview` with a
 * stubbed GraphQL API. The landing page data itself is not stubbed: the suggestions must
 * work no matter what the rest of the page does.
 */
const wine = (id: number, name: string) => ({
  __typename: 'Wine',
  id: String(id),
  name,
  type: 'Red',
  wineryName: 'Produsent',
  country: 'France',
  countryCode: 'FR',
});

const WINES = [
  wine(1, 'Pinot Noir Reserve'),
  wine(2, 'Haven Pinot Noir'),
  wine(3, 'Les Plateaux Pinot Noir'),
  wine(4, 'Pinot Noir Estate'),
  wine(5, 'Vieille Vigne Pinot Noir'),
];

async function stubSuggestions(page: Page) {
  const operations = await stubGraphQL(page, {
    WineSuggestions: () => ({
      data: {
        wines: {
          __typename: 'WineConnection',
          totalCount: 18,
          edges: WINES.map((node) => ({ __typename: 'WineEdge', node })),
        },
      },
    }),
    Wine: () => ({ data: { wine: null } }),
  });
  return () => operations.filter((name) => name === 'WineSuggestions').length;
}

const combobox = (page: Page) =>
  page.getByRole('combobox', { name: 'Hva har du lyst til å smake?' });

test.describe('Søkeforslag på forsiden', () => {
  let suggestionRequests: () => number;

  test.beforeEach(async ({ page }) => {
    suggestionRequests = await stubSuggestions(page);
    await page.goto('./');
  });

  test('skriv «noir pinot», velg en vin med piltastene og havn på vinsiden', async ({ page }) => {
    await combobox(page).pressSequentially('noir pinot', { delay: 40 });

    await expect(page.getByRole('option')).toHaveCount(6);
    expect(suggestionRequests()).toBe(1);

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/vin\/2$/);
  });

  test('Enter uten valgt forslag er et vanlig søk', async ({ page }) => {
    await combobox(page).pressSequentially('pinot', { delay: 40 });
    await expect(page.getByRole('option')).toHaveCount(6);

    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/sok\?q=pinot$/);
  });

  test('alle forslagene er synlige og ikke skjult av siden rundt', async ({ page }) => {
    // Tall enough that nothing needs to scroll: scrolling into view can move the content
    // inside a clipping section, which would hide the very problem this test looks for.
    const { width } = page.viewportSize() ?? { width: 1280 };
    await page.setViewportSize({ width, height: 1400 });
    await combobox(page).pressSequentially('pinot', { delay: 40 });
    const last = page.getByRole('option', { name: 'Se alle 18 treff for «pinot»' });
    await expect(last).toBeAttached();

    // A clipped element still has a size, so check what is actually drawn on that spot.
    const box = await last.boundingBox();
    if (!box) throw new Error('The last option has no size.');
    const drawn = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('[role="option"]')?.textContent,
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(drawn).toContain('Se alle 18 treff');

    await last.click();
    await expect(page).toHaveURL(/\/sok\?q=pinot$/);
  });

  test('Escape lukker forslagene, og fokus blir i søkefeltet', async ({ page }) => {
    await combobox(page).pressSequentially('pinot', { delay: 40 });
    await expect(page.getByRole('option')).toHaveCount(6);

    await page.keyboard.press('Escape');

    await expect(page.getByRole('option')).toHaveCount(0);
    await expect(combobox(page)).toBeFocused();
    await expect(combobox(page)).toHaveValue('pinot');
  });

  test('har ingen axe-brudd med åpne forslag', async ({ page }) => {
    await combobox(page).pressSequentially('pinot', { delay: 40 });
    await expect(page.getByRole('option')).toHaveCount(6);

    const axe = await new AxeBuilder({ page })
      .include('form[role="search"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axe.violations).toEqual([]);
  });

  test('har ingen horisontal scroll ved 320 px med åpne forslag', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await combobox(page).pressSequentially('pinot', { delay: 40 });
    await expect(page.getByRole('option')).toHaveCount(6);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});
