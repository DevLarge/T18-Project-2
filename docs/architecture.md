# Architecture and technology choices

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
| Colour theme | `light-dark()` and `color-scheme` in `tokens.css`. The choice is kept in `localStorage` and set on `<html>` by a small script in `index.html` | Each colour is written once, and the page has the right theme at the first paint | Separate `prefers-color-scheme` blocks in `tokens.css` and six CSS modules, which we had first and which the user could not override |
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

## State management

We have no global store such as Redux. State lives in two places, each chosen for what it holds:

- **Server data in the Apollo cache.** Wines, reviews, lists and the logged-in user are normalised by
  id, so a wine changed in one place (a new review, a heart on a card) is updated everywhere it is
  shown. `typePolicies` in `frontend/src/lib/apollo.ts` merge the pages of «Last inn flere» into one
  list per search, filter and sort, and the same for the lists and reviews on «Min side». The list
  buttons change at once with an optimistic answer, and go back with a message if saving fails.
- **User choices in the URL.** Search text, filters, sort order and the order on «Min side» are URL
  parameters, so a reload, a shared link and the back button all give the same result. The search
  field keeps its text in React state and writes it to the URL after 300 ms.

What is left is local to one component, such as whether a dialog is open, and stays in `useState`.
Two small things belong to the browser and not to the account, so they are kept in `localStorage`:
the colour theme, and which set of search shortcuts the landing page showed last.

See [API](api.md) for the schema and example queries.

## Code structure

```
frontend/src/
  app/           routes and the app shell (AppLayout connects the features to the header)
  components/    shared components (layout/ and ui/). They do not import from features/:
                 what they need comes through props. An ESLint rule checks this.
  features/      one folder per feature: landing/, search/, wine/, my/ («Min side»),
                 lists/ (the list buttons) and auth/ (login and the demo user)
  hooks/         shared React hooks
  lib/           pure functions and types
  styles/        design tokens and global CSS
backend/src/
  schema.ts      GraphQL schema
  resolvers.ts   GraphQL resolvers
  loaders.ts     DataLoader batching
  wine-query.ts  builds the SQL for search, filtering and sorting
  review-query.ts builds the SQL for the search in a user's reviews
  rating-stats.ts keeps the stored average and count on each wine up to date
  auth/          user accounts, passwords and sessions
  lists/         favourites, top 4, «Vil prøve» and «Har prøvd»
  demo/          the demo user
  scripts/       import of X-Wines, the demo user, and cleanup of test users
backend/migrations/  database migrations (node-pg-migrate)
```
