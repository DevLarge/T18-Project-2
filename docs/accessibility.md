# Accessibility

Our goal is WCAG 2.1 level AA. We design for users with reduced vision, hearing, motor skills and cognition.

## Implemented

- Semantic HTML: landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, lists for groups of cards, and `<article>` for each wine card. We try to use `div` and `span` only for layout. See [conventions](workflow.md#semantic-html).
- A skip link to the main content, and visible focus on all interactive elements. An end-to-end test tabs through the main pages and fails if an element gets focus without a visible mark. On the search page, «Hopp til resultatene» goes past the search field and the filters to the number of hits. The search field on the landing page has a light ring outside its border, so focus shows against the wine red as well as the white field (at least 6.5:1).
- After navigation, focus moves to the page's `h1`. Screen reader users then hear that the page has changed.
- Ratings are always shown as text, for example "4,6 av 5 · 23 dommer". The stars have a text alternative, so a screen reader reads «3,5 av 5 stjerner» instead of five images.
- Giving a review works with the keyboard: the stars are radio buttons, so the arrow keys move through every half star, and each half is at least 24 × 24 px to click (WCAG 2.5.8).
- Loading states are announced in a live region. Errors use `role="alert"` and have a "Prøv igjen" button. The message after saving a review stays in the same live region, so it is announced.
- Click targets are at least 44 × 44 px, and an end-to-end test measures them on the main pages on desktop and mobile. There are three exceptions. The heart and the bookmark on the wine cards are 44 × 40 px, so they sit closer together. Each half star in the review form is 24 × 48 px. Both are above the 24 × 24 px that WCAG 2.5.8 asks for. Links in running text and the grape links on the wine page are as tall as the text, which WCAG 2.5.8 allows for links in text.
- The list buttons are toggle buttons (`aria-pressed`). On the wine page they have visible text in a named group. On the cards they are icons, with the wine's name in the accessible name («Favoritt Origem Merlot»). A pressed button gets a filled icon and a background, so the state does not rest on colour alone.
- «Endre topp 4» uses buttons only, no drag and drop: «Flytt opp», «Flytt ned», «Ta ut» and «Legg til», named with the wine. Each change is read out, focus never jumps to the top of the page, and a button that does nothing right now (`aria-disabled`) can still have focus.
- When a wine disappears from a list on «Min side», a live region says so and focus moves to the list's heading.
- Animations respect `prefers-reduced-motion`.
- No horizontal scrolling at 320 px width (WCAG 1.4.10, reflow).
- Text contrast is at least 4.9:1 in both light and dark mode.
- The theme choice («Lys», «Mørk», «System») is three native radio buttons in a `fieldset`, so it works with the arrow keys and a screen reader. An end-to-end test runs axe in dark mode too.
- `lang="nb"` and a separate page title for each page.

## How we check it

- vitest-axe on components and pages.
- Playwright with axe-core against WCAG 2.1 A and AA, on desktop and mobile.
- An automated test for reflow at 320 px.
- Manual testing with only the keyboard.
- Screen reader flows: Playwright steps through the flows and checks where focus goes and what the live regions say, for example after removing a filter, a failed login or saving a review. See [screen reader testing](screen-reader.md) for what we found and fixed, and the script for testing by hand with VoiceOver.

## Some known gaps

- VoiceOver has been tested on macOS with Safari, automated and by hand. NVDA on Windows and VoiceOver on iPhone are not tested yet. See [screen reader testing](screen-reader.md).
- After a search from the front page, VoiceOver does not always announce the number of hits. It reads the heading «Utforsk viner», and the number of hits is the next item. When a filter or the search changes on the search page itself, the number is announced. See [the step that failed](screen-reader.md#the-one-step-that-failed-on-27-november).
- eslint-plugin-jsx-a11y is not set up. The axe tests on components and pages cover many of the same rules.
