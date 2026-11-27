import { expect, test, type Page } from '@playwright/test';
import { fakeApi, loggedIn } from './support/fakeApi';

/*
 * E2E for two promises in docs/accessibility.md: every click target is at least 44 × 44 px, and every
 * element that can get focus shows it. Goes through the main pages, logged out and logged in,
 * on both desktop and mobile. Runs against `vite preview` with the fake API in support/fakeApi.ts.
 *
 * The exceptions are the ones that document lists:
 * - links in running text, and the grape links on the wine page, which are a comma list;
 * - the heart and the bookmark on the wine cards, 44 × 40 px;
 * - each half star in the review form, at least 24 × 24 px.
 */

const INTERACTIVE =
  'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/** The visible click targets that are smaller than they should be, as «name width×height». */
function smallTargets(page: Page) {
  return page.evaluate((selector) => {
    const small: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (el.closest('[inert], [aria-hidden="true"]')) continue;

      let rect = el.getBoundingClientRect();
      // A link that covers its whole card (WineCard, RecentReviews): the card is the target.
      const after = getComputedStyle(el, '::after');
      if (after.content !== 'none' && after.position === 'absolute' && el.offsetParent) {
        rect = el.offsetParent.getBoundingClientRect();
      }
      // A hidden checkbox or radio button is clicked through its label.
      const label = el instanceof HTMLInputElement ? el.labels?.[0] : undefined;
      if (label && (el.type === 'checkbox' || el.type === 'radio')) {
        rect = label.getBoundingClientRect();
      }
      // Not shown (the skip link until it has focus, the closed menu).
      if (rect.width <= 1 || rect.height <= 1) continue;

      const parent = el.parentElement;
      const inText =
        el.tagName === 'A' &&
        style.display === 'inline' &&
        (el.closest('dd') !== null ||
          [...(parent?.childNodes ?? [])].some(
            (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
          ));
      if (inText) continue;

      const name = `${el.tagName.toLowerCase()} «${el.getAttribute('aria-label') ?? el.textContent?.trim() ?? ''}»`;
      const [minWidth, minHeight] =
        el instanceof HTMLInputElement && el.type === 'radio' && el.name === 'rating'
          ? [24, 24]
          : /^(Favoritt|Vil prøve) /.test(el.getAttribute('aria-label') ?? '') &&
              el.closest('article')
            ? [44, 40]
            : [44, 44];
      if (rect.width < minWidth - 0.5 || rect.height < minHeight - 0.5) {
        small.push(`${name} ${Math.round(rect.width)}×${Math.round(rect.height)}`);
      }
    }
    return small;
  }, INTERACTIVE);
}

/**
 * Tabs through the whole page and returns the elements where focus has no visible mark: no
 * outline on the element, on its ::after (a link that covers its card) or on a parent close by
 * (the star around a radio button), and no focus colour on the border around the search field.
 */
async function elementsWithoutFocusMark(page: Page) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const missing: string[] = [];
  const seen = new Set<string>();
  for (let step = 0; step < 200; step++) {
    await page.keyboard.press('Tab');
    const result = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      el.dataset.focusStep ??= String(document.querySelectorAll('[data-focus-step]').length);
      const focusColour = getComputedStyle(document.documentElement)
        .getPropertyValue('--color-focus')
        .trim();
      const probe = document.createElement('span');
      probe.style.color = focusColour;
      document.body.append(probe);
      const focusRgb = getComputedStyle(probe).color;
      probe.remove();

      const outlined = (style: CSSStyleDeclaration) =>
        style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
      const styles = [getComputedStyle(el), getComputedStyle(el, '::after')];
      let parent = el.parentElement;
      for (let i = 0; i < 3 && parent; i++, parent = parent.parentElement) {
        styles.push(getComputedStyle(parent));
      }
      const marked = styles.some(
        (style) =>
          outlined(style) ||
          (parseFloat(style.borderTopWidth) >= 2 && style.borderTopColor === focusRgb),
      );
      const name = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? '';
      return { id: el.dataset.focusStep, marked, name: `${el.tagName.toLowerCase()} «${name}»` };
    });
    if (!result || seen.has(result.id)) break;
    seen.add(result.id);
    if (!result.marked) missing.push(result.name);
  }
  return missing;
}

async function expectTargetsAndFocus(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await smallTargets(page)).toEqual([]);
  expect(await elementsWithoutFocusMark(page)).toEqual([]);
}

test.use({ reducedMotion: 'reduce' });

test.describe('Klikkflater og fokus', () => {
  test('logget ut: søk, vin, konto og en side som ikke finnes', async ({ page }) => {
    await fakeApi(page, { loggedIn: false });

    await page.goto('./sok');
    await expect(page.getByRole('article')).toHaveCount(3);
    await expectTargetsAndFocus(page);

    // The filters: in the sidebar on desktop, in a dialog on mobile.
    const openFilters = page.getByRole('button', { name: /^Filtrer/ });
    const onMobile = await openFilters.isVisible();
    if (onMobile) await openFilters.click();
    await expect(page.getByRole('checkbox', { name: /Rødvin/ })).toBeVisible();
    await expectTargetsAndFocus(page);
    await page.getByRole('checkbox', { name: /Rødvin/ }).check();
    if (onMobile) await page.getByRole('button', { name: /^Vis \d+ viner?$/ }).click();

    // With a filter: the chip that removes it, and «Nullstill filtre».
    await expect(page.getByRole('link', { name: 'Nullstill filtre' })).toBeVisible();
    await expectTargetsAndFocus(page);

    await page.goto('./vin/1');
    await expect(page.getByRole('link', { name: 'Logg inn for å gi din dom' })).toBeVisible();
    await expectTargetsAndFocus(page);

    await page.goto('./konto');
    await expectTargetsAndFocus(page);
    await page.getByRole('main').getByRole('button', { name: 'Lag bruker' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Lag bruker' })).toBeVisible();
    await expectTargetsAndFocus(page);

    await page.goto('./finnes-ikke');
    await expectTargetsAndFocus(page);
  });

  test('logget inn: vin med stjerner, Min side, en liste og kontoen', async ({ page }) => {
    await fakeApi(page);

    await page.goto('./vin/1');
    await loggedIn(page);
    await page.getByRole('main').getByRole('button', { name: 'Favoritt', exact: true }).click();
    await expect(page.getByRole('radio', { name: '0,5 av 5 stjerner' })).toBeAttached();
    await expectTargetsAndFocus(page);

    await page.goto('./mine');
    await expect(page.getByRole('link', { name: 'Se favoritten' })).toBeVisible();
    await expectTargetsAndFocus(page);

    await page.goto('./mine/favoritter');
    await expect(page.getByRole('link', { name: 'Tilbake til Min side' })).toBeVisible();
    await expectTargetsAndFocus(page);

    await page.goto('./konto');
    await expect(page.getByRole('link', { name: 'Gå til Min side' })).toBeVisible();
    await expectTargetsAndFocus(page);
  });
});
