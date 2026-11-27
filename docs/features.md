# Status and features

## Status

Every requirement for project 2 is met, and the table shows what is built. The site on the VM runs the
same version as `main`. What we did not get to is listed under
[Further work and known issues](further-work.md).

| Area | Status | Note |
|---|---|---|
| Landing page | Done | Shows real data from the API: key figures, the six wine types, and the newest student reviews under «Nylig dømt». Under the search field is a line of search shortcuts («Prøv: Til pizza · Riesling · …») |
| GraphQL API: search, filter, sort, pagination | Done | Queries `wines`, `wine` and `filterOptions` |
| Database schema and X-Wines import | Done | Tables and indexes come from the migrations in `backend/migrations/` |
| Frontend deployed on the VM | Done | Deep links such as `/project2/sok` work on reload |
| Backend running on the VM | Done | Runs as a systemd service, see [VM guide](vm.md) |
| Apollo Client in the frontend | Done | |
| Search page with results | Done | Search with debounce, number of hits and "Last inn flere" at `/sok` |
| Filtering and sorting in the user interface | Done | Filter panel, active filters and sorting on `/sok` |
| Wine detail page | Done | Facts, food pairing, the shared average, the rating distribution and student reviews at `/vin/:id` |
| Student reviews (stored in the database) | Done | 0.5–5 stars and an optional comment, saved and shown at once on the wine page. They count in the shared average |
| «Min side» (profile) | Done | The top 4 in its own frame, the newest wines on each list with «Se alle», and the newest reviews, behind login. A page for each list, and for all reviews (newest or oldest first) |
| User accounts | Done | Register, log in and log out at `/konto`, with sessions in PostgreSQL and an `httpOnly` cookie |
| Reviews tied to accounts | Done | Writing a review requires login, and the username is shown as the author. Older anonymous reviews are kept as «Anonym student» |
| Favourites, top 4, «Vil prøve» and «Har prøvd» per user | Done | Heart and bookmark on the wine cards, all three on the wine page, and «Endre topp 4» on «Min side». See [API](api.md#wine-lists) |
| Demo user for testing | Done | One-click button on `/konto`, or `demo` / `kork-og-krone`, see [Demo user](../README.md#demo-user) |
| Search suggestions and search in your own reviews | Done | Up to five wines while typing on the landing page, and a search field on «Mine dommer» |
| Larger dataset on the VM | Done | Full version: 100 646 wines and 21 013 536 ratings |
| Light and dark theme | Done | «Lys / Mørk / System» in the header, and in «Meny» on mobile. The choice is kept in the browser |
| Continuous integration (CI) | Done, without a runner | git.ntnu.no has no runner for us. `npm run check` runs before every pull request, and the deploy script runs it again on `main` and stops before the site if a check fails. See [Workflow](workflow.md) |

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
| Wine lists: favourite, «Vil prøve» and «Har prøvd» | Done | Done | Stored per user and public, so they follow the user between browsers. Heart and bookmark on the wine cards, all three on the wine page, and each list on «Min side». The buttons change at once and go back with a message if saving fails. Visitors are sent to log in and back. «Har prøvd» takes a wine off «Vil prøve», and a saved review marks the wine as tried. A tried wine can still go back on «Vil prøve», and is then on both, as explained behind «Slik virker listene» on the wine page. See [«Vil prøve» and «Har prøvd»](api.md#rules). A «Vil prøve» list from before login moves to the user once. See [API](api.md#wine-lists) |
| Search shortcuts | Not needed | Done | A line of five links under the search field on the landing page, and on the search page when there are no hits: one food, one grape, one country and type, one type and one other search. There are five sets, and each new visit shows the next one |
| Colour theme | Not needed | Done | The site follows the system setting until the user chooses «Lys» or «Mørk» in the header. The choice is kept in `localStorage`, and a small script in `index.html` sets it before the first paint, so the page never flashes the wrong colours |
| Top 4 favourites | Done | Done | Shown in its own frame on «Min side», with four numbered places. «Endre topp 4» chooses and orders them with buttons that work with the keyboard and a screen reader, without drag and drop |
| «Min side» | Done | Done | `/mine` with the top 4, the lists and the reviews, a page for each list at `/mine/favoritter`, `/mine/vil-prove` and `/mine/har-provd`, and `/mine/dommer`, newest or oldest first, with a search in the wine names and the comments. Behind login |
| User accounts | Done | Done | Register, log in and log out at `/konto`. Errors are shown next to the field they are about, in Norwegian. Sessions in PostgreSQL with an `httpOnly` cookie |
| Reviews with login | Done | Done | Only logged-in users can write, change or delete a review, and only their own. Visitors see the reviews and a link to log in, which brings them back to the wine. `User.reviews` lists a user's reviews for the profile page |
