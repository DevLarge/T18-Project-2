# Screen reader testing

How we test Kork & Krone with a screen reader, what we found, and what is still left to check. Issue #47.

## How we test

Three parts, because none is enough on its own.

1. **The accessibility tree, automated.** A screen reader reads the accessibility tree that the browser builds from the page, not the page itself. We read that tree for every page and step through each flow in Chromium (Playwright), and record after every action where focus is and what the live regions say. The flows that matter are in `frontend/e2e/screenreader.spec.ts`, so they stay fixed.
2. **The real VoiceOver, automated.** `npm run voiceover` runs the script below with VoiceOver and records what it says. The result is in the [VoiceOver report](voiceover-report.md). This shows how VoiceOver phrases things and whether live regions are announced, which the accessibility tree cannot.
3. **A person with VoiceOver.** The automated run cannot judge whether something is understandable, too long or annoying. Someone in the group goes through the script by hand before each submission.

## What we found and fixed

Found by stepping through the flows. Each one has a test that fails without the fix.

| Where                                                         | Problem                                                                                                                                                                  | Fix                                                                                                   |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Search: active filters                                        | Removing a filter removed the link the user was on. Focus fell back to the top of the page, so the screen reader started from the top again.                             | Focus moves to the next filter, or to the h1 when none are left.                                      |
| Search: «Nullstill filtre» and the links when nothing matched | Same: the link disappears with the click.                                                                                                                                | Focus moves to the h1, and the live region reads the new result.                                      |
| Wine page: saving or deleting a review                        | The buttons are disabled while saving, and the form is rebuilt after the first save. Focus was lost both times.                                                          | Focus goes back to the submit button once the result has been announced.                              |
| Wine page: saving a review                                    | The page announced «Laster vin …» while it refreshed, and showed a skeleton above the wine.                                                                              | Only the first load is announced and shown.                                                           |
| Login                                                         | The button was disabled while logging in, so focus was lost when the login failed.                                                                                       | `aria-disabled` instead of `disabled`, so focus stays on the button. Double clicks are still ignored. |
| Login: «Lag bruker» / «Logg inn»                              | The form changed, but focus stayed on the switch button, so nothing told the user which form they were in.                                                               | Focus moves to the new h1, and the page title changes with it.                                        |
| Lag bruker: the password field                                | «Minst 8 tegn.» was shown under the field but not read with it. Only the username had its hint linked.                                                                   | `aria-describedby` on the password field too.                                                         |
| The «Vil prøve» list: removing a wine                         | The card disappeared with the button, focus was lost, and nothing was announced.                                                                                         | The live region says «Fjernet fra listen. 1 vin igjen.», and focus moves to the list heading.         |
| All pages, in development only                                | React StrictMode runs effects twice, so focus jumped to the h1 on the very first load. Production did not do this, so testing on the dev server gave a different result. | The layout compares with the previous path instead of counting renders.                               |

Checked and fine: landmarks, one h1 per page, focus on the h1 after navigation, page titles, names on all buttons and form fields, «Vil prøve» as a toggle button (`aria-pressed`), the star rating as ten radio buttons, star ratings as text, the filter dialog (focus inside, Escape closes, focus back to the button), «Last inn flere» (focus on the first new wine), and the live regions for search results, loading and errors.

## Automated test with VoiceOver

[Guidepup](https://www.guidepup.dev/) controls VoiceOver and records every phrase it says. Playwright opens the app in WebKit, the engine in Safari, and moves focus and presses keys like a keyboard user. Each step in the script below has the phrases we expect, and the report marks the steps that did not say them. Only on macOS.

Once per machine, in your own terminal, from `frontend/` after `npm install`:

    npx @guidepup/setup setup
    npx @guidepup/setup install voiceover

The first command lets VoiceOver be controlled with AppleScript, and asks for Accessibility and Automation permission for the terminal (or the app that runs the command). The second downloads the VoiceOver settings that Guidepup uses during the run, and only works where `@guidepup/guidepup` is installed, which is why it runs from `frontend/`. Your own VoiceOver settings are put back afterwards.

Then start the backend and the dev server, and run from `frontend/`:

    npm run voiceover            # all steps
    npm run voiceover -- 5,9     # only steps 5 and 9

VoiceOver talks while it runs, and the keyboard and mouse should be left alone until it is done. Turn on Do Not Disturb first, because VoiceOver reads notifications too. The report is written to [docs/voiceover-report.md](voiceover-report.md). Commit it, so the latest result is in the repository. A run of only some steps replaces the report with only those steps, so make the last run a full one.

The script registers a new user, `vo_` and the time, for the steps that need login. Delete those users afterwards if you run it against a shared database.

If the run stops with «VoiceOver cannot be started» and `EPERM … symlink`, the terminal is not allowed to write VoiceOver's settings. Give the terminal Full Disk Access in System Settings, under Privacy & Security, then quit the terminal and open it again.

## Manual test with VoiceOver

Use VoiceOver on macOS with **Safari**, the combination most VoiceOver users have. Test against the dev server with the backend running, or against the VM. `npm run preview` has no API proxy, so the data does not load there.

- Turn VoiceOver on and off: <kbd>Cmd</kbd> + <kbd>F5</kbd>.
- <kbd>VO</kbd> is <kbd>Ctrl</kbd> + <kbd>Option</kbd>. <kbd>VO</kbd> + arrow keys read the next or previous item.
- <kbd>VO</kbd> + <kbd>U</kbd> opens the rotor, with lists of headings, links, landmarks and form controls.
- <kbd>Tab</kbd> moves between controls. <kbd>Space</kbd> or <kbd>Enter</kbd> uses them.

For each step, write down what VoiceOver says if it differs from the expected result.

| #   | Step                                                                                                         | Expected                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Open the front page. Open the rotor and look at landmarks and headings.                                      | Banner, «Hovedmeny», main and footer. One h1, then h2 for each section.                                                                                       |
| 2   | <kbd>Tab</kbd> once from the top. If Safari skips links, <kbd>Option</kbd> + <kbd>Tab</kbd>.                 | «Hopp til hovedinnhold, lenke». <kbd>Enter</kbd> goes to the main content.                                                                                    |
| 3   | Type «pinot» in the search field and press <kbd>Enter</kbd>.                                                 | The new page is announced with its h1, «Utforsk viner». Then «Viser … viner for «pinot»».                                                                     |
| 4   | Go to the first wine card with <kbd>VO</kbd> + arrows.                                                       | Type and country, the name as a heading and link, the winery, «Fellesskapet 4,9 av 5 · 8 vurderinger», then «Favoritt …» and «Vil prøve …» as toggle buttons. |
| 5   | Tick «Rødvin» in the filters with <kbd>Space</kbd>.                                                          | «checked, Rødvin, … viner» after <kbd>Space</kbd>, then the new number of hits.                                                                               |
| 6   | <kbd>Tab</kbd> to «Fjern filteret Rødvin» and press <kbd>Enter</kbd>.                                        | Focus on the next filter, or on «Utforsk viner» if it was the last. Then the new number of hits.                                                              |
| 7   | Search for «finnesikke».                                                                                     | «Ingen treff», and the text that explains why, with the suggestions.                                                                                          |
| 8   | Log in first: steps 8 to 11 need a user. Open a wine. Find «Gi din dom» and use the arrow keys in the stars. | «0,5 av 5 stjerner, radio button, 1 of 10», and so on up to 5.                                                                                                |
| 9   | Choose 4 stars, write a comment, press «Lagre dommen».                                                       | «Dommen er lagret.» Focus on «Oppdater dommen».                                                                                                               |
| 10  | Press «Slett dommen».                                                                                        | «Dommen er slettet.» Focus on «Lagre dommen».                                                                                                                 |
| 11  | Press «Vil prøve» on the wine page, then go to `/mine/vil-prove` and press it again on the card.             | «Fjernet fra listen. Listen er tom.» Focus on «Vil prøve, heading level 1».                                                                                   |
| 12  | Log out. Go to «Logg inn», log in with a wrong password.                                                     | «Feil brukernavn eller passord.» Focus still on «Logg inn».                                                                                                   |
| 13  | Press «Lag bruker».                                                                                          | «Lag bruker, heading level 1». The field hints are read with the fields.                                                                                      |
| 14  | On a phone-sized window: open «Filtrer», choose a filter, close with «Vis … viner».                          | The dialog is announced with its heading, and focus goes back to «Filtrer (1 valgt)».                                                                         |
| 15  | Turn off the network (Wi-Fi) and search.                                                                     | «Du er frakoblet …», and the error message says what is wrong.                                                                                                |

### Results

| Date        | How                                        | Browser and screen reader           | Result                                                                                                                                                                                                                                                                                                                                                |
| ----------- | ------------------------------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 16 Nov 2026 | Automated, `npm run voiceover`             | WebKit 27.2 + VoiceOver, macOS 26.6 | 11 of 15 steps passed. See the [report](voiceover-report.md).                                                                                                                                                                                                                                                                                         |
| 25 Nov 2026 | By hand, on the VM                         | Safari + VoiceOver (macOS)          | Steps 1–5 and 15 passed, step 2 with a note (see below). Steps 6–14 not run. Found: empty required fields are read as «kreves, ugyldige data».                                                                                                                                                                                                        |
| 26 Nov 2026 | By hand, locally with the fix              | Safari + VoiceOver (macOS)          | All 15 steps passed. Empty required fields are no longer read as invalid.                                                                                                                                                                                                                                                                             |
| 27 Nov 2026 | Automated, `npm run voiceover`, three runs | WebKit 27.2 + VoiceOver, macOS 26.6 | 14 of 15 steps passed in the last run, which is the one in the [report](voiceover-report.md). Step 3 failed: the number of hits was not announced. The two runs before it passed 11 and 10 steps, before we fixed the script (see below). Nobody tested by hand this day. The local database had the Full data, so the counts are higher than before. |

## What the VoiceOver run found

Fixed:

- **Lists were not read as lists.** Safari and VoiceOver ignore the list role on a `<ul>` or `<ol>` without bullets (`list-style: none`), unless it is inside `<nav>` or has `role="list"`. The suggestions on the front page were read as «group» instead of «list, 5 items», and the same went for search results, filters, reviews and categories. All 11 lists now have `role="list"`, and `src/test/listRoles.test.ts` fails if a new list does not.

- **«invalid data» before the user had done anything.** Safari reads an empty `required` field as invalid unless `aria-invalid` says otherwise. The login fields and the stars now always have `aria-invalid`, which is `false` until a failed attempt. VoiceOver now reads «Brukernavn, kreves, tekstfelt» and «0,5 av 5 stjerner, kreves, valgknapp, 1 av 10». ARIA 1.2 does not list `aria-invalid` for radio buttons, but Safari still uses it, as the run by hand on 26 November showed. `AuthForm.test.tsx` and `ReviewForm.test.tsx` fail without the fix.

Confirmed with VoiceOver on 27 November: the focus fixes above work. After removing the last filter, VoiceOver says «heading level 1, Utforsk viner», then the new number of hits. After saving a review it says «Oppdater dommen, button», then «Dommen er lagret.» After deleting it, «Lagre dommen, button», then «Dommen er slettet.» The live regions for reviews, «Vil prøve», failed login and the offline banner are all read. After Space on a filter it says «checked, Rødvin, 7 845 viner», then the new number of hits. The field rules are read with the fields: «Brukernavn, 3–30 tegn: bokstavene a–z, tall og understrek. Store bokstaver blir små.»

What is new since 16 November is read as it should be:

- **The colour theme** is «Fargetema, group» with three radio buttons, and the chosen one is «System, selected radio button, 3 of 3».
- **The search field on the front page** is «Hva har du lyst til å smake?, list box pop up, collapsed, combo box».
- **A wine card** ends with «Favoritt …, toggle button» and «Vil prøve …, toggle button».

### The one step that failed on 27 November

**Step 3: after a search from the front page, VoiceOver did not announce the number of hits.** It said «heading level 1, Utforsk viner» and then nothing more. The text «Viser 24 av 13 504 viner for «pinot»» was on the page, and it is the next thing VoiceOver reads when the user moves on.

This comes and goes. In the first run of the day VoiceOver said both the heading and the number of hits, and by hand on 25 and 26 November the step passed. We think the cause is timing: the page is new, focus moves to the heading, and the number of hits arrives in its live region about 60 ms later, before VoiceOver follows that region. When the user changes a filter on the same page (steps 5 and 6), the number of hits is announced every time. It is listed under [known gaps](accessibility.md#some-known-gaps).

### What we changed in the script on 27 November

The first two runs passed 11 and 10 of 15 steps. None of those failures was a fault in the app, so we fixed the script and ran it a third time:

- **It lost phrases.** The script started a new program each time it asked VoiceOver for its last phrase, a few times each second. When VoiceOver said two things right after each other, the first was gone before the script asked. Now one program runs for the whole test and asks about 30 times each second. The script also keeps listening for 2.5 seconds after the last key press of a step.
- **Step 2 presses Option + Tab.** Safari's Tab skips links unless «Press Tab to highlight each item» is on, so plain Tab went to the first form control: the search field before, and the colour theme now. Option + Tab is Safari's key for every item, and it goes to «Hopp til hovedinnhold». This is not a bug in the app. VoiceOver users also reach the skip link as the first item with VO + arrows (step 1).
- **Step 4** stopped reading before «Vil prøve», because the card has a «Favoritt» button now. It reads two more items.
- **Step 5** failed on the «unchecked» that VoiceOver says when focus lands on the box, before Space. It now asks for «checked» together with «Rødvin».
- **Step 12** found two buttons, «Logg inn» and «Logg inn som demobruker». It now asks for the exact name.

A notification from another app takes over the speech and can replace a phrase, as one did in the second run. Turn on Do Not Disturb before a run.

The automated run does not replace the test by hand. On 26 November, all 15 steps passed by hand. In step 2 that day, plain Tab went straight to «Hopp til hovedinnhold». On 25 November it went to the second link, because VoiceOver already stood on the skip link when the page loaded, and Shift + Tab reached it.

In Safari, Tab also skips the stars, for the same reason as in step 2. VoiceOver users reach them with VO + arrows.

If there is time, also test with NVDA and Firefox on Windows, and VoiceOver on an iPhone.
