# Screen reader testing

How we test Kork & Krone with a screen reader, what we found, and what is still left to check. Issue #47.

## How we test

Two parts, because neither is enough on its own.

1. **The accessibility tree, automated.** A screen reader reads the accessibility tree that the browser builds from the page, not the page itself. We read that tree for every page and step through each flow in Chromium (Playwright), and record after every action where focus is and what the live regions say. The flows that matter are in `frontend/e2e/screenreader.spec.ts`, so they stay fixed.
2. **A real screen reader, by hand.** The automated checks cannot tell how a screen reader phrases things, or whether it reads something twice. That needs a person with VoiceOver, using the script below.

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
| Mine anmeldelser: removing a wine from «Vil prøve»            | The card disappeared with the button, focus was lost, and nothing was announced.                                                                                         | The live region says «Fjernet fra listen. 1 vin igjen.», and focus moves to the list heading.         |
| All pages, in development only                                | React StrictMode runs effects twice, so focus jumped to the h1 on the very first load. Production did not do this, so testing on the dev server gave a different result. | The layout compares with the previous path instead of counting renders.                               |

Checked and fine: landmarks, one h1 per page, focus on the h1 after navigation, page titles, names on all buttons and form fields, «Vil prøve» as a toggle button (`aria-pressed`), the star rating as ten radio buttons, star ratings as text, the filter dialog (focus inside, Escape closes, focus back to the button), «Last inn flere» (focus on the first new wine), and the live regions for search results, loading and errors.

## Manual test with VoiceOver

Use VoiceOver on macOS with **Safari**, the combination most VoiceOver users have. Test against the production build (`npm run build && npm run preview` in `frontend/`) or the VM.

- Turn VoiceOver on and off: <kbd>Cmd</kbd> + <kbd>F5</kbd>.
- <kbd>VO</kbd> is <kbd>Ctrl</kbd> + <kbd>Option</kbd>. <kbd>VO</kbd> + arrow keys read the next or previous item.
- <kbd>VO</kbd> + <kbd>U</kbd> opens the rotor, with lists of headings, links, landmarks and form controls.
- <kbd>Tab</kbd> moves between controls. <kbd>Space</kbd> or <kbd>Enter</kbd> uses them.

For each step, write down what VoiceOver says if it differs from the expected result.

| #   | Step                                                                                              | Expected                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Open the front page. Open the rotor and look at landmarks and headings.                           | Banner, «Hovedmeny», main and footer. One h1, then h2 for each section.                                                                  |
| 2   | <kbd>Tab</kbd> once from the top.                                                                 | «Hopp til hovedinnhold, lenke». <kbd>Enter</kbd> goes to the main content.                                                               |
| 3   | Type «pinot» in the search field and press <kbd>Enter</kbd>.                                      | The new page is announced with its h1, «Utforsk viner». Then «Viser … viner for «pinot»».                                                |
| 4   | Go to the first wine card with <kbd>VO</kbd> + arrows.                                            | Type and country, the name as a heading and link, the winery, «Fellesskapet 4,9 av 5 · 8 vurderinger», and «Vil prøve …, toggle button». |
| 5   | Tick «Rødvin» in the filters with <kbd>Space</kbd>.                                               | «Rødvin, 11 viner, checked» (not «unchecked»), then the new number of hits.                                                              |
| 6   | <kbd>Tab</kbd> to «Fjern filteret Rødvin» and press <kbd>Enter</kbd>.                             | Focus on the next filter, or on «Utforsk viner» if it was the last. Then the new number of hits.                                         |
| 7   | Search for «finnesikke».                                                                          | «Ingen treff», and the text that explains why, with the suggestions.                                                                     |
| 8   | Open a wine. Find «Gi din dom» and use the arrow keys in the stars.                               | «0,5 av 5 stjerner, radio button, 1 of 10», and so on up to 5.                                                                           |
| 9   | Choose 4 stars, write a comment, press «Lagre dommen».                                            | «Dommen er lagret.» Focus on «Oppdater dommen».                                                                                          |
| 10  | Press «Slett dommen».                                                                             | «Dommen er slettet.» Focus on «Lagre dommen».                                                                                            |
| 11  | Press «Vil prøve» on the wine page, then go to «Mine anmeldelser» and press it again on the card. | «Fjernet fra listen. Listen er tom.» Focus on «Vil prøve, heading level 2».                                                              |
| 12  | Go to «Logg inn», log in with a wrong password.                                                   | «Feil brukernavn eller passord.» Focus still on «Logg inn».                                                                              |
| 13  | Press «Lag bruker».                                                                               | «Lag bruker, heading level 1». The field hints are read with the fields.                                                                 |
| 14  | On a phone-sized window: open «Filtrer», choose a filter, close with «Vis … viner».               | The dialog is announced with its heading, and focus goes back to «Filtrer (1 valgt)».                                                    |
| 15  | Turn off the network (Wi-Fi) and search.                                                          | «Du er frakoblet …», and the error message says what is wrong.                                                                           |

### Results

| Date | Who | Browser and screen reader  | Result      |
| ---- | --- | -------------------------- | ----------- |
|      |     | Safari + VoiceOver (macOS) | Not run yet |

If there is time, also test with NVDA and Firefox on Windows, and VoiceOver on an iPhone.
