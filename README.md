# Kork & Krone

**Last updated:** 26 November 2026
**Submission:** 4 (working system, ready for feedback on every aspect)
**Status:** In progress. See [Status for submission 4](#status-for-submission-4).

<!--
HOW TO MAINTAIN THIS FILE
- Update "Last updated" in every pull request that changes this file.
- Update the status table and "Plan ahead" when a feature is merged.
- Comments like this one are guidance for us. They are not shown on git.ntnu.no.
  Delete a comment when the section it describes is filled in.
-->

Kork & Krone is a wine review site for students, inspired by Vivino. It is a group project in IT2810 Web Development at NTNU (group T18).

The app is in Norwegian, because its users are Norwegian students. The code and the documentation are in English, as is common in software projects.

Students can search, filter and sort a catalogue of wines. Each wine shows one average of all ratings, from the X-Wines dataset and from other students, and how many gave each score. Students give their own verdict as 0.5 to 5 stars, in half stars.

- **Application:** [it2810-18.idi.ntnu.no/project2/](http://it2810-18.idi.ntnu.no/project2/). Requires the NTNU network or VPN.
- **GraphQL API:** `/project2/graphql` on the VM, `localhost:3001/graphql` locally.

## Contents

1. [Status for submission 4](#status-for-submission-4)
2. [Get started](#get-started) (and the [demo user](#demo-user))
3. [Features](#features)
4. [Architecture and technology choices](#architecture-and-technology-choices)
5. [Data](#data)
6. [Accessibility](#accessibility)
7. [Sustainability](#sustainability)
8. [Testing](#testing)
9. [Code quality and conventions](#code-quality-and-conventions)
10. [Use of AI](#use-of-ai)
11. [Plan ahead](#plan-ahead)
12. [Further documentation](#further-documentation)

---

## Status for submission 4

Submission 4 should be a working system, ready for feedback on every aspect. The table shows where each
part stands. We keep working between submissions, so reviewers may see changes that are not documented
yet, depending on when the review is made.

| Area | Status | Note |
|---|---|---|
| Landing page | Done | Shows real data from the API, including the newest student reviews under «Nylig dømt» |
| GraphQL API: search, filter, sort, pagination | Done | Queries `wines`, `wine` and `filterOptions` |
| Database schema and X-Wines import | Done | Tables and indexes come from the migrations in `backend/migrations/` |
| Frontend deployed on the VM | Done | Deep links such as `/project2/sok` work on reload |
| Backend running on the VM | Done | Runs as a systemd service, see [VM guide](docs/vm.md) |
| Apollo Client in the frontend | Done | |
| Search page with results | Done | Search with debounce, number of hits and "Last inn flere" at `/sok` |
| Filtering and sorting in the user interface | Done | Filter panel, active filters and sorting on `/sok` |
| Wine detail page | Done | Facts, food pairing, the shared average, the rating distribution and student reviews at `/vin/:id` |
| Student reviews (stored in the database) | Done | 0.5–5 stars and an optional comment, saved and shown at once on the wine page. They count in the shared average |
| «Min side» (profile) | Done | The top 4 in its own frame, the newest wines on each list with «Se alle», and the newest reviews, behind login. A page for each list, and for all reviews (newest or oldest first) |
| User accounts | Done | Register, log in and log out at `/konto`, with sessions in PostgreSQL and an `httpOnly` cookie |
| Reviews tied to accounts | Done | Writing a review requires login, and the username is shown as the author. Older anonymous reviews are kept as «Anonym student» |
| Favourites, top 4, «Vil prøve» and «Har prøvd» per user | Done | Heart and bookmark on the wine cards, all three on the wine page, and «Endre topp 4» on «Min side». See [API](docs/api.md#wine-lists) |
| Demo user for testing | Done | `demo` / `kork-og-krone`, see [Demo user](#demo-user) |
| Larger dataset on the VM | Done | Full version: 100 646 wines and 21 013 536 ratings |
| Continuous integration (CI) | Not yet started | Needs a self-hosted runner |

### What we want feedback on

We would like feedback on anything, but these are the parts we are least sure about:

- The landing page: is it too much at once, and is the order of the sections right?
- Student reviews: half stars with the mouse and the keyboard, and whether the distribution is understandable.
- Accessibility, especially with a screen reader, which we have not tested with ourselves.
- Architectural and technological choices, and the API design in docs/api.md.

## Get started

Requires Node.js 24 or newer and PostgreSQL. See [setup](docs/setup.md) and [database](docs/database.md) for details.

```bash
git clone https://git.ntnu.no/IT2810-H26/T18-Project-2.git
cd T18-Project-2
npm ci --prefix backend
npm ci --prefix frontend
cp backend/.env.example backend/.env    # then set your database password
npm run db:migrate --prefix backend
npm run db:seed:test --prefix backend
npm run db:seed:demo --prefix backend   # the demo user below
```

Start the backend and the frontend in two terminals:

```bash
cd backend && npm run dev     # http://localhost:3001/graphql
cd frontend && npm run dev    # http://localhost:5173/project2/
```

The landing page needs the backend for wines and categories. Without it, the page shows an error message with a "Prøv igjen" button.

To deploy on the VM, run `./scripts/deploy.sh` there. See the [VM guide](docs/vm.md).

### Demo user

To try the features that need login without registering, log in at `/konto` with:

| Username | Password |
|---|---|
| `demo` | `kork-og-krone` |

The user has favourites with a top 4, wines on «Vil prøve» and «Har prøvd», and some reviews. It exists
on the VM, and locally after `npm run db:seed:demo`.

Everyone with the link can log in as `demo` and change its lists and reviews, and the lists are
public. Do not store anything private on this user. If someone has left it in a strange state, run
`npm run db:seed:demo` in `backend/` (on the VM too): it puts the lists, the reviews and the password
back as they were.

Searching and reading reviews never require login.

## Features

This section describes what users can do. "Backend" means the API supports the feature. "UI" means it is visible on the site.

| Feature | Backend | UI | Description |
|---|---|---|---|
| Search | Done | Done | Ignores case and accents. Matches name, winery, region and grapes, with the words in any order, so «noir pinot» finds Pinot Noir. Waits 300 ms after the last key press |
| Search suggestions | Done | Done | On the landing page only: up to 5 wines while the user types, with arrow keys, Enter and Escape. The last choice opens all results on `/sok`. Enter without a chosen suggestion is a normal search |
| Filtering | Done | Done | Type, country, grapes, food pairing, minimum rating and alcohol range. Several values can be selected. The counts follow the search and the other filters. On small screens the filters open in a dialog |
| Sorting | Done | Done | Top rated, most rated, name and alcohol. Always sorts the whole result, not only the loaded page. «Best vurdert» puts wines with at least 50 ratings first, so a 5.0 from five people does not top the list |
| Pagination | Done | Done | Pages behind an opaque cursor that holds an offset. The user loads more results with a button, not with infinite scroll. Focus moves to the first new wine |
| Search state in the URL | Not needed | Done | `?q=&type=&land=&drue=&mat=&vurdering=&alkohol=&sort=`. Survives reloads. Typing replaces the history entry, so the back button leaves the search instead of stepping through every word |
| Wine detail page | Done (`wine(id)`) | Done | Name, winery, region, grapes, alcohol, body, acidity, vintages and food pairing in Norwegian. Grapes and food link to the search |
| Student reviews | Done | Done | 0.5–5 stars in half stars and an optional comment, stored in PostgreSQL. Hover the left half of a star for half a star, or use the arrow keys. The page updates at once without a reload. One review per student per wine |
| Shared average and distribution | Done | Done | Student reviews count in the average together with X-Wines, also when sorting and filtering. The wine page shows how many gave each score |
| Wine lists: favourite, «Vil prøve» and «Har prøvd» | Done | Done | Stored per user and public, so they follow the user between browsers. Heart and bookmark on the wine cards, all three on the wine page, and each list on «Min side». The buttons change at once and go back with a message if saving fails. Visitors are sent to log in and back. «Har prøvd» takes a wine off «Vil prøve», and a saved review marks the wine as tried. A tried wine can still go back on «Vil prøve», and is then on both, as explained behind «Slik virker listene» on the wine page. See [«Vil prøve» and «Har prøvd»](#vil-prøve-and-har-prøvd). A «Vil prøve» list from before login moves to the user once. See [API](docs/api.md#wine-lists) |
| Top 4 favourites | Done | Done | Shown in its own frame on «Min side», with four numbered places. «Endre topp 4» chooses and orders them with buttons that work with the keyboard and a screen reader, without drag and drop |
| «Min side» | Done | Done | `/mine` with the top 4, the lists and the reviews, a page for each list at `/mine/favoritter`, `/mine/vil-prove` and `/mine/har-provd`, and `/mine/dommer`, newest or oldest first, with a search in the wine names and the comments. Behind login |
| User accounts | Done | Done | Register, log in and log out at `/konto`. Errors are shown next to the field they are about, in Norwegian. Sessions in PostgreSQL with an `httpOnly` cookie |
| Reviews with login | Done | Done | Only logged-in users can write, change or delete a review, and only their own. Visitors see the reviews and a link to log in, which brings them back to the wine. `User.reviews` lists a user's reviews for the profile page |

## Architecture and technology choices

```
Browser (React)
   |  GraphQL over HTTP (Apollo Client)
   v
Apache on the VM: serves the built frontend and forwards /project2/graphql
   |
   v
Apollo Server on Express (Node.js, TypeScript)
   |  SQL (pg)
   v
PostgreSQL with pg_trgm
```

Each row explains what we chose, why, and what else we considered. Added as the group makes a new choice.

| Area | Choice | Why | Alternatives considered |
|---|---|---|---|
| Frontend | React 19, TypeScript, Vite | Required by the course. Vite gives fast builds and splits code per page | – |
| Routing | React Router | Search state lives in the URL, so it can be shared and survives reloads | Keeping state only in React |
| State management | Apollo Client cache and URL parameters | Server data is kept in the Apollo cache. User choices are kept in the URL. Nothing is left that needs a global store | Redux, Zustand |
| Styling | CSS Modules and design tokens in `styles/tokens.css` | No runtime cost and no extra dependency. Tokens make dark mode and consistent colours easy | Tailwind, styled-components |
| API | GraphQL with Apollo Server on Express | Required by the course. The client asks only for the fields it shows, which saves data | REST |
| Database | PostgreSQL with the `pg_trgm` extension | Fast text search with `ILIKE` also on many rows. Already available on the VM | MongoDB, SQLite |
| Database changes | Migrations with node-pg-migrate | Everyone and the VM get the same database by running one command, without deleting and rebuilding it | Editing a single schema file by hand |
| Pagination | GraphQL connection with an opaque cursor that holds an offset. Pages are merged in the Apollo cache | Simple, and works with every sort order. The frontend never reads the cursor, so we can switch to keyset pagination later without changing it | Keyset pagination: faster deep into large results, but harder to combine with many sort orders |
| Search, filtering and sorting | In the database | Scales to large datasets. The frontend never loads the whole catalogue | Filtering in the browser |
| Rating average | Stored on the wine and recalculated when a review is saved or deleted | Sorting and filtering by rating never has to count millions of rows | Calculating the average for every query |
| «Best vurdert» | Wines with at least 50 ratings first, then the rest, each part by average and then number of ratings | A 5.0 from five people topped the list before. 50 is just under the median (about 58), so more than half the catalogue (56 333 wines) qualifies. Wines under the limit are not hidden, so the number of hits is the same for every sort order. An index follows the same order, so the first page is fast | A weighted average (as on IMDb): fairer, but needs its own stored column to be fast. Hiding wines under the limit |
| List buttons | `myLists` asked for with each wine, read from the cache with `useFragment`, and changed with an optimistic answer | A page of wines needs no extra request, every button for a wine agrees, and a click shows at once | Fetching the lists of each wine separately, or waiting for the API before the button changes |
| Top 4 editor | Buttons to move, add and take out, with a live region and focus kept on the button | Works the same with a keyboard, a screen reader, a switch and a finger, and is simple to test | Drag and drop, which needs a second way to do the same for keyboard and screen reader users |
| Expired session | An Apollo link that fetches `me` again when the API says `UNAUTHENTICATED` | The whole page shows at once that the user is logged out, wherever the error came from | Checking for the error in each feature |
| Batched lookups | DataLoader for reviews and ratings per wine | A page of wines runs one query per field instead of one per wine (the N+1 problem) | One query per wine |
| Search state flow | Field text in React state, debounced into the URL, and the query reads only the URL | One source of truth for the search, so reload, shared links and the back button all give the same result | Sending a request directly from the input |
| Search suggestions | Downshift (`useCombobox`) | A tested implementation of the WAI-ARIA combobox pattern with no styling of its own, so it fits our design. Building our own risks subtle errors with keyboard and screen readers. It adds about 13 kB (gzip) to the landing page | Our own combobox, React Aria, Headless UI |
| Filter panel on small screens | Native `<dialog>` with `showModal()` | The browser handles focus trapping, Escape and returning focus, with no extra JavaScript | A dialog library |
| Filter counts | One count query per group that leaves out the group's own filter | The user can see what each choice gives before choosing, and values can be combined | Fixed counts for the whole catalogue |
| Testing | Vitest, React Testing Library, Playwright, axe | Vitest shares configuration with Vite. Playwright tests real browsers, also on mobile | Jest, Cypress |
| Deployment | Apache serves static files, the backend runs as a systemd service, and one script (`scripts/deploy.sh`) updates both | Matches the course VM. The backend starts again after a crash or a restart of the VM, and a deploy is the same steps every time | Starting the backend by hand with `nohup`, which we did first |

See [API](docs/api.md) for the schema and example queries.

## Data

We use the [X-Wines](https://github.com/rogerioxavier/X-Wines) dataset. It is released under CC0 (public domain). It contains 100 646 wines and about 21 million real ratings, with grapes, alcohol content, country, region and food pairing.

**Why not Vinmonopolet?** We first planned to use the Vinmonopolet API. The open API only provides product ID, name and date of change. That is too little for filtering and sorting. The import script in `scripts/` is kept for a possible later feature.

| Version | Wines | Ratings | Used for |
|---|---|---|---|
| Test | 100 | 1 000 | Local development and automated tests |
| Slim | 1 007 | 150 000 | The VM until 17 November 2026 |
| Full | 100 646 | 21 013 536 | The VM, and the load test below |

Local development uses the Test version. The VM uses the Full version, so anyone testing the site
can see that search, filters and pagination stay fast with 100 000 wines and 21 million ratings.
The Full files are not in the repository. The [VM guide](docs/vm.md) explains where to download
them and how to load them.

### Load test with the Full dataset

We loaded the Full version locally and on the VM to show that the solution scales. Search, filtering,
sorting and pagination run in PostgreSQL with indexes (a trigram index for text search and B-tree and
GIN indexes for sorting and filters), and the average and count are stored on the wine, so no query
ever counts 21 million rows. The frontend never loads more than one page of results.

Measured locally on 16 November 2026, on a MacBook Air M4 with PostgreSQL 17, and on the VM on
17 November 2026, on one core of an AMD EPYC 7742 with PostgreSQL 18:

| Step | Rows | Local | VM |
|---|---|---|---|
| Import of wines | 100 646 | 4.8 s | 14.1 s |
| Import of ratings | 21 013 536 | 228.8 s | 443.0 s |
| Recalculating every average | 100 646 wines | 15.3 s | 13.4 s |

| Request | Local | VM |
|---|---|---|
| First page, sorted by rating | 55 ms | 12 ms |
| Search for "pinot noir" | 49 ms | 32 ms |
| Red wine from Italy, rating 4+, sorted by name | 23 ms | 15 ms |
| Counts for every filter group | 57 ms | 344 ms |

On the VM, each request was sent with `curl` through Apache, and the table shows the median of three
runs after one warm-up. The filter counts go through every wine that matches, and the VM has only one
CPU core, so that request is the slowest there.

The database is 2.4 GB in total: 2.2 GB of ratings and 156 MB of wines.
After the import, the VM has 2.7 GB of disk left.

The ratings file is 1 GB, which is larger as one string than Node allows, so the import reads it line
by line and writes it in batches of 5 000. That keeps the memory use flat, whichever version is loaded.

This is subject to change as needed.

Citation: de Azambuja, R.X.; Morais, A.J.; Filipe, V. X-Wines: A Wine Dataset for Recommender Systems and Machine Learning. *Big Data Cogn. Comput.* 2023, 7, 20. https://doi.org/10.3390/bdcc7010020

## Accessibility

Our goal is WCAG 2.1 level AA. We design for users with reduced vision, hearing, motor skills and cognition.

### Implemented

- Semantic HTML: landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, lists for groups of cards, and `<article>` for each wine card. We try to use `div` and `span` only for layout. See [conventions](#code-quality-and-conventions).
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
- `lang="nb"` and a separate page title for each page.

### How we check it

- vitest-axe on components and pages.
- Playwright with axe-core against WCAG 2.1 A and AA, on desktop and mobile.
- An automated test for reflow at 320 px.
- Manual testing with only the keyboard.
- Screen reader flows: Playwright steps through the flows and checks where focus goes and what the live regions say, for example after removing a filter, a failed login or saving a review. See [screen reader testing](docs/screen-reader.md) for what we found and fixed, and the script for testing by hand with VoiceOver.

### Some known gaps

- VoiceOver has been tested on macOS with Safari, automated and by hand. NVDA on Windows and VoiceOver on iPhone are not tested yet. See [screen reader testing](docs/screen-reader.md).- eslint-plugin-jsx-a11y is not set up yet.

## Sustainability

We follow the principle from the course: measure, set a budget and show the numbers.

### Design choices

- No video or large images on the landing page. They would slow the page down and use power and bandwidth on every visit, without helping anyone find a wine. A video makes sense where the first impression is the point, such as the website for a portfolio, a restaurant or a stunt driver. Here the wines are the point, so the landing page opens with the search field. The app has no image or video files at all; the bottle on the landing page is drawn in SVG in the code.
- SVG bottle illustrations instead of product photos. One small reusable component replaces thousands of images.
- System fonts. The site downloads no web fonts.
- Dark mode via `prefers-color-scheme`. This uses less energy on OLED screens.
- A "Last inn flere" button instead of infinite scrolling. Data is only loaded when the user asks for it.

### Technical choices

- Code splitting per page with `React.lazy`. The landing page does not load the code for search and the detail page.
- The landing page loads all its content in one GraphQL query, with only the fields it shows. The only other request is `Me` (who is logged in), which every page shares and Apollo caches. An end-to-end test checks both.
- Search, filtering, sorting and pagination run in the database. A page returns at most 50 wines.
- The rating average is stored on the wine, so no query counts millions of rows.
- DataLoader batches the lookups a page needs, so a page of wines runs one query per field instead of one per wine.
- The Apollo cache, so we do not fetch the same data twice. Going back to a wine the user has already seen sends no requests at all.
- Debounce on the search field (300 ms). An end-to-end test checks that a whole word sends only one search.
- Apache compresses HTML, CSS and JavaScript with gzip. The main JavaScript file goes from 435 kB to 136 kB.
- Apache sends cache headers for the built files. The JavaScript and CSS files have a hash of their content in the name, so the browser keeps them for a year and does not ask for them again (`Cache-Control: public, max-age=31536000, immutable`). `index.html` gets `no-cache`: the browser asks on every visit if it has changed, and gets a short «not changed» answer when it has not. Before, Apache sent only an `ETag`, so the browser had to guess how long to keep each file or ask again for every one. The [VM guide](docs/vm.md#cache-headers) has the configuration.
- The main area of every page is at least one screen tall, so the footer does not jump while a page's code loads (see the layout shift below).

**Planned:**
- Compress the API's JSON responses in Apache. Today they are sent uncompressed.

### Budget and measurements

Measured on 23 November 2026 on the VM, with the Full dataset (100 646 wines). The bytes are what
actually went over the network (`transferSize` from the browser's Resource Timing API), so compressed
files count at their compressed size. A first visit is with an empty cache, a repeat visit is a reload
afterwards.

| Metric | Budget | Measured | Date | How we measure |
|---|---|---|---|---|
| JavaScript on the landing page (gzip) | Less than 150 kB | 163.6 kB (over budget) | 23 Nov 2026 | Transferred JavaScript on the VM, from Resource Timing |
| Data transferred, landing page | Less than 300 kB | 172.5 kB in 20 requests on the first visit, 6.6 kB on a repeat visit | 23 Nov 2026 | Resource Timing on the VM |
| Data transferred, wine page | Less than 300 kB | 173.8 kB on the first visit, 14.6 kB on a repeat visit, 0 kB back to the same wine within the app | 23 Nov 2026 | Same method |
| Data transferred in a fixed search scenario | Less than 500 kB | 335.3 kB: 289.8 kB of code and styles, and 45.5 kB from the API in 7 requests | 23 Nov 2026 | Same method, through the whole scenario |
| Lighthouse (mobile) | Performance at least 90, accessibility 100 | On the VM: performance 78, accessibility 100, best practices 74, SEO 100 on the landing page, and 79 / 100 / 74 / 100 on the search page | 23 Nov 2026 | Lighthouse in Chrome DevTools, incognito, against the VM |
| Cumulative Layout Shift (CLS) | Less than 0.1 | 0.356 on the VM before the fix. 0.021 on the landing page and 0.005 on the search page after it, measured locally | 23 Nov 2026 | Lighthouse, as above |
| CO2 per visit | Less than 0.1 g | Landing page 0.026 g (0.001 g repeat visit), wine page 0.026 g (0.002 g repeat visit), the whole search scenario 0.051 g | 23 Nov 2026 | CO2.js 0.16, Sustainable Web Design model v4 (`perVisit`), with the transferred bytes |

The search scenario is: open the landing page, search for "riesling", filter on white wine, and load one
more page of results. We first planned red wine, but there are only 7 red rieslings, too few for a second
page, so we changed it to white wine.

**What the numbers show.** A first visit is mostly code: 163.6 of the 172.5 kB on the landing page is
JavaScript. After that, the browser keeps the code and Apollo keeps the data, so a repeat visit costs
6.6 kB, and moving around inside the app costs only the data for what is new. The whole search scenario,
with two pages of results, stays well under its budget.

**JavaScript over budget.** The landing page has been over the 150 kB budget since we added Apollo
Client. Lighthouse reports 46 kB of JavaScript that the landing page loads without using. We keep the
budget rather than raising it, and look at splitting out more of the code that only other pages need.

**Layout shift.** Lighthouse showed that the low performance score came mainly from Cumulative Layout
Shift: 0.356, where under 0.1 is good. While a page's code loaded, only «Laster …» was in the main area,
so the footer sat high up and was pushed down when the page came. We gave the main area a minimum height
of one screen, and CLS went down to 0.021 on the landing page and 0.005 on the search page. These after
numbers are from a local build (`npm run build` and `npm run preview`), because the fix was not on the VM
yet. Local runs have no network between the browser and the server, so we only compare CLS from them,
not the other numbers.

**Best practices 74.** The VM serves the site over HTTP, not HTTPS, which Lighthouse marks down. The same
build gets 96 locally, where Chrome treats `localhost` as secure.

**Earlier numbers.** On 30 October, Lighthouse performance was 39, mainly because Apache did not
compress files at the time and the test was run over VPN. Turning on compression took it to 78.

## Testing

| Level | Tools | What we test | Number of tests |
|---|---|---|---|
| Unit and components (frontend) | Vitest, React Testing Library, user-event, vitest-axe | URL parameters, formatting, mapping of API data, data hooks, components, the landing page, the wine page with reviews, the list buttons, «Min side», the list pages, the reviews page and «Endre topp 4», the cache rules for the lists, an expired session, loading, empty and error states, and axe on each component | 421 in 46 files |
| Unit (backend) | Vitest | Parsing of X-Wines CSV files, building SQL for search, filtering and sorting and for the search in a user's reviews, review validation, and passwords, sessions and rate limiting | 147 in 17 files (42 tests, 4 files skipped: they need a test database) |
| End-to-end | Playwright with axe-core, desktop and mobile | Landing, search and detail pages with a stubbed API: one request per page load, debounce, search, filters, sorting, load more, reload, back button, from search to wine and back, the filter dialog on mobile, no hits, wine not found, API errors, keyboard use, reflow at 320 px, the wine lists (also after a reload, with login on the way, and the move of an old list), «Min side» from login to logout with the top 4 chosen with the keyboard, click targets of at least 44 × 44 px and visible focus on the main pages, and no axe violations (WCAG 2.1 AA) | 110 (6 skipped) |
| API | Vitest with Apollo Server (`executeOperation`) | Login, reviews, wine lists, the top 4 and the demo user through real GraphQL requests, with a fake browser per user that keeps the cookie. The review tests run against a separate test database (`TEST_DATABASE_URL`), see [API](docs/api.md#database-tests) | Count again |
| End-to-end with the backend | Playwright, desktop | The same pages against the real backend and a PostgreSQL test database (`TEST_DATABASE_URL`), with nothing stubbed: search, filter, sorting and «Last inn flere» on the 100 test wines, a new user with login, logout and a wrong password, a review from search to «Min side», a favourite that follows the user to another browser, and two users who review the same wine. See [API](docs/api.md#end-to-end-tests-with-the-backend) | 11 in 5 files |

Counted on 16 November 2026. The skipped backend tests run the user store against a real database, and need `TEST_DATABASE_URL`.

**Coverage (frontend, 7 November 2026):** lines 98.93 %, branches 85.3 %, functions 97.14 %, statements 90.97 %.

Vitest enforces a minimum of 80 % for lines, functions and statements and 75 % for branches (`vitest.config.ts`).
We will add the missing tests before raising the limits further, and we do not lower the limits to make the run pass.

We leave out `main.tsx`, test files, test helpers and mock data, because they contain no application logic.
Run `npm run test:coverage` in `frontend/` to see the full report. It prints a link to an HTML report in `frontend/coverage/`, coloured green at 100 %, yellow from 80 %, orange below 80 % and red at 0 %.

### Run the tests

```bash
cd frontend
npm run test:run
npm run e2e        # first time: npx playwright install chromium
npm run e2e:api    # against the real backend; needs TEST_DATABASE_URL, see docs/api.md

cd ../backend
npm test
```

### Slow or timed-out end-to-end tests

The axe scan is the slowest single step in the end-to-end tests: 0.2–0.8 s per scan, also with 16 workers or with every CPU core busy. No test takes more than about 6 s under that load. A test that hits the 30 s timeout is stuck, not slow, so a higher timeout or `test.slow()` only hides the problem.

- Each axe scan runs after a web-first assertion that the page shows what the test expects (for example `toHaveText` on the list), so axe scans the finished page and never waits for it.
- The tests build into their own folder (`node_modules/.cache/e2e-dist`) and start their own server on port 4175, which is never reused. `vite preview` reads the files from disk on every request, so a `vite build` into `dist/` while the tests ran (the Build step of `npm run check`, or a second check in the same folder) used to empty the folder for a moment. A page loaded in that moment got no app, and a random test timed out (issue #148).
- `actionTimeout` and `navigationTimeout` are 10 s (`playwright.config.ts`), so a stuck step fails at that step with its name, instead of as «Test timeout of 30000ms exceeded».

If a test times out: read which step it stopped at in the error or in `npx playwright show-report`. Then run it alone with `npx playwright test e2e/<file>.spec.ts:<line> --project=<desktop|mobil> --repeat-each=20`. If it only fails together with other tests, look for something they share (a server, a folder, a port) before you blame the load.

## Code quality and conventions

### Workflow

- One issue per task and one branch per issue. Changes go through a pull request.
- Make tests and preferably update documentation as you go.
- Another group member must review every pull request (`.github/CODEOWNERS`).
- Before a pull request, run `npm run check` from the repository root. It runs Prettier, ESLint, type checking, tests with coverage and the build, and links to the coverage report. See [workflow](docs/workflow.md).

### Tools

- ESLint and Prettier in both frontend and backend, with the same settings. The frontend also has the React Hooks rules.
- Strict TypeScript in both frontend and backend. Both use TypeScript 6, because typescript-eslint does not support TypeScript 7 yet.

<!--
When added, write: "eslint-plugin-jsx-a11y checks accessibility rules in JSX."
When CI is set up, write what it runs, for example: "CI runs lint, type checking, tests with coverage and build on every pull request."
If git.ntnu.no has no CI runners, write that, and describe the alternative (for example husky with lint-staged before each commit).
-->

### Code structure

```
frontend/src/
  app/           routes and the app shell
  components/    shared components (layout/ and ui/)
  features/      one folder per feature: landing/, search/, wine/, my/
  hooks/         shared React hooks
  lib/           pure functions and types
  styles/        design tokens and global CSS
backend/src/
  schema.ts      GraphQL schema
  resolvers.ts   GraphQL resolvers
  loaders.ts     DataLoader batching
  wine-query.ts  builds the SQL for search, filtering and sorting
  auth/          user accounts, passwords and sessions
  scripts/       import of X-Wines, the demo user, and cleanup of test users
backend/migrations/  database migrations (node-pg-migrate)
```

### Language

- English for everything in code and on git: names, comments, tests, commits, pull requests and documentation.
- Norwegian (bokmål) for everything users see or hear: text in the interface, error messages, `aria-label`, `alt` text and page titles.
- Numbers and dates are formatted with `Intl` and the `nb-NO` locale.

### Semantic HTML

- We always try to use the semantic element that exists for the purpose: `button`, `a`, `label`, `fieldset`, `ul`, `article`, `time` and so on.
- `div` and `span` are only used for layout. If we use them where a semantic element could fit, a code comment should explain why.

## Use of AI

We use AI tools to plan, to write and change code and tests, to find the cause of errors, to review and to write documentation. A group member answers for every change an AI tool makes, and the change goes through the same checks and the same review as code we write ourselves.

### Tools and tasks

| Tool | Where it runs | What we use it for |
|---|---|---|
| Claude Code | In the terminal or the Claude desktop app, with access to the repository | Code and tests for one issue at a time, running `npm run check` and the tests, finding the cause of errors, a first review of pull requests, documentation, and reading other groups' repositories in the peer review |
| Cline with models from gpt.ntnu.no | In VS Code, with language models that NTNU runs on its HPC cluster | The same kind of tasks as Claude Code, from the editor |
| ChatGPT | In the browser, without access to the repository | Questions, planning, and explaining error messages and library documentation |

### Setup and shared context

- There is no shared AI configuration in the repository. Each of us runs the tools on our own machine, and local settings (`.claude/`) are kept out of git.
- The tools get the same context as a new group member would: the issue with its goal, tasks and «done when», this README, [workflow](docs/workflow.md) with the rules for language, commits and checks, and the code.
- We give a tool one issue at a time, on the issue's own branch, so that each change is small enough to read in a review. A group member commits, opens the pull request and has to be able to explain the change.

### How we check what the AI makes

- `npm run check` must pass: Prettier, ESLint, TypeScript, the tests with coverage limits, and the build.
- New behaviour gets a test, and we make sure that the test can fail: we undo the fix or break the code on purpose and check that the test goes red.
- For changes in the interface, we look at the page at desktop and phone width, and try it with the keyboard.
- Another group member reviews every pull request before it is merged (`.github/CODEOWNERS`). AI-written code is often correct, but can be longer than needed or solve the wrong problem.
- Sometimes we ask Claude Code to review a pull request first. In the review of the VoiceOver test ([PR #144](https://git.ntnu.no/IT2810-H26/T18-Project-2/pull/144)) it ran the tests and found, among other things, a broken table row in the report and an `aria-invalid` on the stars that the `radio` role does not support. The human reviewer checked the findings and chose what to send to the author.

### Example: click targets ([#117](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/117))

**What the AI did.** The README said that every click target was at least 44 × 44 px, but nobody had measured it. We asked Claude Code to check. It wrote a script that opened 36 page states on desktop and mobile, measured every link and button, and tabbed through each page. It found about 15 kinds of standalone links and buttons that were 18 to 41 px tall, for example «Utforsk alle viner» and «Logg inn for å gi din dom». Its fix gave them a minimum height of 44 px.

**What we changed.** On a phone, the taller wine link under «Nylig dømt» pushed «· Rødvin» onto a line of its own. We made the whole card the link instead, as on the wine cards. The login box on the wine page had also grown by about 25 px, so we reduced its padding. In the README, we replaced the old claim with the real exceptions.

**How we checked it.** The script became an end-to-end test (`frontend/e2e/targets.spec.ts`). It fails if a target is too small, or if Tab reaches an element without a visible focus mark. We ran it without the CSS fix, and again with the focus outline removed, and it failed both times. Then `npm run check -- --e2e` passed, and the pull request went to review like any other.

### What we learned

- AI is good at work that is wide but simple, such as measuring every button on every page. That is slow to do by hand, so we would probably not have done it.
- It is often wrong in ways that look right. The first fix in the example passed every check and looked fine on a desktop. Only the phone view showed the problem.
- Text often sounds "right" whether it is true or not, and that holds for text written with AI too. The 44 px claim in the example was not true. Where we can, a claim in the README is now backed by a test or a measurement.
- Large changes are hard to review. When a tool writes a lot at once, the reviewer has more to read and it's easier to miss things. Small issues help, but the reviewer still has to read the code and not only the description.
- We learn less from code we did not write ourselves. That is why the person who opens the pull request has to be able to explain it.
- Our marking was not consistent. Claude Code adds a «Co-Authored-By» line to the commits it writes, and 18 commits on `main` have one, but most of the AI-assisted work has none. The git history therefore does not show how much we used AI. That is why we now mark it in the pull request instead.

### How we mark AI use

Every pull request description ends with one line that says which AI tool was used and for what, for example «AI: Claude Code wrote the first fix and the test. We changed the card layout.» If no AI was used, the line says «AI: none». We do not mark single commits.

## Plan ahead

### Next: towards the final submission

- [x] Login in the interface: forms for register and login, and reviews tied to the account instead of the anonymous ID.
- [x] Favourites with a top 4, «Vil prøve» and «Har prøvd» stored per user (backend and API).
- [x] The lists in the interface: heart, bookmark and «Har prøvd» on the wines.
- [x] Profile page («Min side») with the top 4, the lists and the user's reviews.
- [x] Wishlist stored in the backend, so it follows the user between devices.
- [ ] Calmer landing page: less text, and a separate «Om» page.
- [ ] CI, an enforced coverage threshold, and eslint-plugin-jsx-a11y.
- [x] Measure sustainability and fill in the budget table.
- [ ] Compress API responses and set cache header in Apache.
- [x] Screen reader test.
- [x] A written reflection on the use of AI.
- [x] Prettier and ESLint in the backend, like in the frontend.

### Done

- [x] Search, filtering, sorting and pagination in the database, with the whole result set.
- [x] Wine detail page.
- [x] Student reviews: GraphQL mutation, database tables, validation, and the new rating shown at once.
- [x] Half stars, a shared average and the rating distribution.
- [x] «Min side» with the top 4, the lists and the reviews, and a page for each.
- [x] User accounts in the backend.
- [x] Database migrations.
- [x] Larger dataset on the VM.

### Some known issues

- Country is not part of the search text, because the country filter covers it.
- The search suggestions add about 13 kB (gzip) of JavaScript to the landing page, which is already over budget. Not measured on the VM yet.
- The cursors in the API hold an offset, which is slower deep into large results. To be solved together with the larger dataset.
- The database and its user are still called `vinmonopolet` and `vinmonopolet_app`, from before we switched dataset. Renaming would mean everyone rebuilding their database, so we kept the names.
- Reviews from before login have no account and are shown as «Anonym student». The old `student` table they belong to will be removed later.

<!--
Remove known issues as they are fixed.
-->

## Further documentation

- [Setup](docs/setup.md): Git, dependencies, `.env` and local start
- [Database](docs/database.md): PostgreSQL on macOS, Windows and Ubuntu
- [VM](docs/vm.md): the deploy script, first-time setup, Apache, backups and loading the dataset
- [API](docs/api.md): GraphQL queries, user accounts, reviews, wine lists, the demo user, database tests and the X-Wines citation
- [Manual testing](docs/manual-testing.md): how to test login, reviews, wine lists and the demo user by hand
- [Screen reader testing](docs/screen-reader.md): what we found, what we fixed and the VoiceOver script
- [Workflow](docs/workflow.md): branches, reviews and checks
- [Tasks](docs/tasks.md): requirements and sketches