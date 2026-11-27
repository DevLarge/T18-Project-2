# API

The backend is a GraphQL API built with Apollo Server on Express, written in TypeScript.
It runs on port `3001`. Open [localhost:3001/graphql](http://localhost:3001/graphql)
in a browser to try queries in Apollo Sandbox.

## Data

The catalog uses the [X-Wines](https://github.com/rogerioxavier/X-Wines) dataset (CC0).
`backend/data/xwines-test` holds the Test version (100 wines, 1000 ratings) for local
development and tests. The tables are defined in the migrations in `backend/migrations/`.

From `backend/`:

```bash
npm run db:migrate      # create tables and indexes (safe to run again)
npm run db:seed:test   # load the Test version (safe to run again)
npm run db:seed:demo   # the demo user, see "Demo user" below (safe to run again)
```

Citation: de Azambuja, R.X.; Morais, A.J.; Filipe, V. X-Wines: A Wine Dataset for
Recommender Systems and Machine Learning. Big Data Cogn. Comput. 2023, 7, 20.
https://doi.org/10.3390/bdcc7010020

## Queries

- `wines(search, filter, sort, first, after)`: search, filter and sort the whole catalog.
  `TOP_RATED` (the default) puts wines with at least 50 ratings first, then the rest, each part by
  average. The limit is `TOP_RATED_MIN_COUNT` in `backend/src/wine-query.ts`.
  Returns `totalCount`, `edges { cursor node }` and `pageInfo { hasNextPage endCursor }`.
  Pass `pageInfo.endCursor` as `after` to load the next page. `first` is at most 50.
- `wine(id)`: one wine, or `null` if it does not exist.
- `filterOptions(search, filter)`: values for the filter panel with the number of wines per value.
  The counts follow the search and the filters in the other groups, but not the group's own filter:
  with `Red` selected, `White` still shows what it would add. `grapes` and `harmonize` return the 40
  most common values. Only the requested groups are counted.

Search is case and accent insensitive and matches name, winery, region and grapes. Each word must
be found, in any order, so «noir pinot» finds «Pinot Noir». Up to 10 words are used.
Several values in one filter list mean OR. Search and different filters are combined with AND.

```graphql
query {
  wines(search: "pinot", filter: { types: ["Red"], minRating: 4 }, sort: TOP_RATED, first: 24) {
    totalCount
    edges { node { id name wineryName communityRating } }
    pageInfo { hasNextPage endCursor }
  }
}
```

## Frontend

During development, Vite forwards `/graphql` to the backend. On the VM, Apache forwards
`/project2/graphql`. Use `${import.meta.env.BASE_URL}graphql` as the endpoint so both work.

When any request answers `UNAUTHENTICATED`, the session has ended while the page was open (it
expired, or the user logged out in another tab). A link in `lib/apollo.ts` then fetches `me` again,
so the header, the review form and the list buttons all show that nobody is logged in. After a
login or logout, `AuthProvider` calls `resetStore()`, which empties the cache and fetches the
queries on the page again, `me` included, with the new cookie.

## Tests

`npm test` in `backend/` runs the unit tests. The API tests that need PostgreSQL are described
under [Database tests](#database-tests).

## Student reviews

A review is 0.5 to 5 in half stars and an optional comment (max 500 characters).
Writing, changing and deleting a review requires login: the author is always the logged-in user
from the session cookie, never an argument. Reading reviews is open to everyone.

Each user has one review per wine. Saving again replaces the old review, including the comment.

`author` is the author's username. Reviews written before login existed have no account, so their
`author` is `null`, and the frontend shows them as «Anonym student». They are kept so the averages
do not change, and they belong to the old `student` table, which will be removed later.

Student reviews count in `communityRating` and `communityRatingCount` on every wine, together with
the X-Wines ratings. The average is calculated again every time a review is saved or deleted, so
sorting and filtering by rating also follow the students. `ratingDistribution` gives how many gave
each score, for example to draw a bar chart on the wine page.

```graphql
mutation SaveReview($input: ReviewInput!) {         # requires login
  saveReview(input: $input) { id rating comment author updatedAt }
}

query WineReviews($id: ID!) {
  wine(id: $id) {
    studentRating { average count }
    ratingDistribution { rating count }
    reviews(first: 10) { id rating comment author updatedAt }
  }
  myReview(wineId: $id) { id rating comment }       # null when logged out
}

query RecentReviews {
  recentReviews(first: 5) { id rating comment author createdAt wine { id name type } }
}

mutation DeleteReview($wineId: ID!) {               # requires login, deletes only your own
  deleteReview(wineId: $wineId)
}
```

A user's reviews are a field on `User`. Reviews are public, so the field is meant for other users'
profiles as well. `order` is `NEWEST` (the default) or `OLDEST`, by when each review was *given*:
an edit does not move a review, so a review edited while someone pages through the list is neither
skipped nor shown twice. The cursor is the id of the last review on the page, in both orders; pass
the same `order` and `search` with `after`.

`search` keeps only the reviews where every word is in the wine's name or in the comment, in any
order: «chianti lam» finds a Chianti with «perfekt til lam». Like the wine search, it ignores case
and accents («rose» finds «Rosé», and «rosé» finds «rose»), and `%` and `_` are plain characters.
«å» counts as «a», while «æ» and «ø» are letters of their own. At most 10 words are used, and a
blank search lists every review. `totalCount` counts only the reviews that match.

```graphql
query MyReviews($after: String, $order: ReviewOrder!, $search: String) {
  me {
    reviews(first: 10, after: $after, order: $order, search: $search) {
      totalCount
      edges { node { rating comment createdAt updatedAt wine { id name } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}
```

With the variables `{ "order": "NEWEST", "search": "lam" }`, this gives the user's reviews with
«lam» in the wine's name or the comment, newest first.

The SQL is built in `backend/src/review-query.ts`, like the wine search in `wine-query.ts`, and
uses the same search words (`toSearchWords`). The wine's name and the comment are folded in SQL
the same way as the words are folded in JavaScript (`normalize(…, NFD)`, the accents removed,
lowercase), once per review. The index `review_user_id` finds the user's reviews, so the search
only compares those few, and needs no index of its own.

| Error code | When |
|---|---|
| `UNAUTHENTICATED` | `saveReview` or `deleteReview` without a valid session |
| `BAD_USER_INPUT` | A rating that is not 0.5–5 in half stars, a too long comment, an unknown wine, an invalid cursor, or an unknown `order` |

`first` is limited to 50. `studentRating`, `reviews`, `Review.author` and `Review.wine` are loaded
in batches with DataLoader, so a page of wines or reviews runs one query per field instead of one per row.

## Users and login

Students create a user with a username and a password, and stay logged in for 30 days.
The code is in `backend/src/auth/`, the tables in the migration `*_create-user-tables.sql`.

| Table | Holds |
|---|---|
| `app_user` | `id` (generated by PostgreSQL), `username` (unique, lowercase, `^[a-z0-9_]{3,30}$`), `password_hash`, `created_at` |
| `user_session` | `token_hash` (SHA-256 of the cookie token), `user_id`, `created_at`, `expires_at` |

Other tables should refer to `app_user.id`, never to the username.

### How it works

1. `register` or `login` checks the input and the password, creates a random 256-bit token,
   stores its SHA-256 hash in `user_session` and sends the token in the cookie `kk_session`.
2. The browser sends the cookie with every request. The cookie is `HttpOnly` (JavaScript cannot
   read it) and `SameSite=Lax` (not sent with cross-site POSTs). Set `COOKIE_SECURE=true` in
   `backend/.env` if the site is served over HTTPS.
3. The GraphQL context looks up the session only when a resolver asks for the user, so
   requests for wines cost no extra query.
4. `logout` deletes the session row and clears the cookie.

Choices and why:

| Choice | Why | Alternatives considered |
|---|---|---|
| Sessions in PostgreSQL with an `httpOnly` cookie | Logout really ends the session, and anyone can check the state with `psql`. The token never reaches JavaScript, so XSS cannot steal it | JWT in localStorage: cannot be revoked, and readable by any script on the page |
| Only the token hash is stored | A copy of the database cannot be used to log in | Storing the token |
| scrypt from `node:crypto` (N = 2^15, r = 8, p = 3, OWASP) | No extra dependency. Parameters are stored with each hash, so they can be raised later | bcrypt or argon2 (native packages) |
| Username and password only | Enough for a student project. No personal data such as e-mail is stored | E-mail with verification and password reset |
| Max 10 failed logins per username per 15 minutes | Stops guessing passwords. Kept in memory, which is enough for one backend process | Per IP address (all users look like 127.0.0.1 behind Apache) |
| The demo user is never paused | Its password is public, so a limit protects nothing and only lets anyone lock the graders out for 15 minutes | Limit per IP and username (needs `trust proxy` and trusting `X-Forwarded-For` from Apache) |
| `loginAsDemo` without a password, sessions of 24 hours | One click for the graders. The password is public anyway | The frontend sending the public password: the button could still be locked, and the password would be in the bundle |
| At most 1000 demo sessions: each demo login removes the oldest past that | `loginAsDemo` costs no hashing, so a script could add many rows a second. This keeps `user_session` bounded without locking anyone out. Someone spamming can log other demo users out, who then press the button again | A limit on the mutation (a script could use it up and lock the graders out), or no limit (about 8.6 million rows a day at 100 calls a second) |
| Same error for wrong username and wrong password, and the same time | Does not reveal which usernames exist | Separate messages |
| Error codes instead of text | The frontend shows Norwegian text, the backend stays in English | Norwegian messages from the API |

Apollo Server's built-in CSRF protection is on, and it rejects requests that are not JSON or do not
have a preflight header. Together with `SameSite=Lax` it protects the cookie.

### Schema

```graphql
type User { id: ID!  username: String!  createdAt: String! }
input CredentialsInput { username: String!  password: String! }

query   { me { id username createdAt } }          # null when not logged in
mutation Register($input: CredentialsInput!) { register(input: $input) { id username } }
mutation Login($input: CredentialsInput!)    { login(input: $input) { id username } }
mutation LoginAsDemo { loginAsDemo { id username } }   # the demo user, no password
mutation Logout { logout }
```

| Error code | When | Extensions |
|---|---|---|
| `BAD_USER_INPUT` | Registration with an invalid username or password | `field` (`username` or `password`) and `reason` (`USERNAME_TOO_SHORT`, `USERNAME_TOO_LONG`, `USERNAME_INVALID_CHARACTERS`, `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`) |
| `USERNAME_TAKEN` | Registration, also with other casing | `field: "username"` |
| `INVALID_CREDENTIALS` | Wrong username or password | |
| `TOO_MANY_ATTEMPTS` | Too many failed logins for the username | |
| `UNAUTHENTICATED` | A field that needs a logged-in user, called without one | |
| `DEMO_USER_MISSING` | `loginAsDemo` before `npm run db:seed:demo` has been run | |

Usernames are trimmed and lowercased. Passwords need 8 to 128 characters and are never trimmed.

### Adding a feature that needs a logged-in user

In the resolver, call `requireUser()` on the context and use the returned id:

```ts
async setWineInList(_parent: unknown, args: { wineId: string; list: WineList; inList: boolean }, { auth }: Context) {
    const user = await auth.requireUser(); // throws UNAUTHENTICATED
    // ... INSERT INTO user_wine (user_id, wine_id, list) with user.id
}
```

`backend/src/lists/resolvers.ts` is a complete example.

Never take a user id from the arguments: the user is always the one in the session.
In the frontend, put the page under `<RequireAuth>` in `App.tsx`, and read the user with
`useAuthenticatedUser()`.

### Tests

| File | Tests |
|---|---|
| `auth/password.test.ts`, `session-token.test.ts`, `cookies.test.ts`, `credentials.test.ts`, `rate-limit.test.ts` | The building blocks one by one |
| `auth/auth-service.test.ts` | Register, login, logout and session expiry with an in-memory store, and the demo user: never paused (also with other casing), short sessions, the cap on demo sessions, `loginAsDemo` and `DEMO_USER_MISSING` |
| `auth/auth-api.test.ts` | Real GraphQL requests through Apollo Server, with a fake browser that keeps the cookie: two browsers, logout, forged cookies, error codes, and that no field exposes the password hash |
| `auth/user-store.db.test.ts` | The SQL against PostgreSQL, also that removing the oldest sessions keeps the newest and leaves other users alone. Skipped unless `TEST_DATABASE_URL` is set |
| `review-api.db.test.ts` | Reviews through Apollo Server against PostgreSQL, with one fake browser per user: login required, one review per user and wine, users cannot see or delete each other's reviews, the average follows at once, old anonymous reviews, and `User.reviews` newest or oldest first, with pages that neither skip nor repeat a review edited meanwhile, and its search: a word in the comment, the wine's name with and without accents, every word in any order, `%` and `_` as plain characters, a blank search, never another user's reviews, and pages and counts of hits in both orders. `review-query.test.ts` checks the SQL without a database. Skipped unless `TEST_DATABASE_URL` is set |
| `wine-api.db.test.ts` | The wine queries through Apollo Server against PostgreSQL: search with the total and the next page from the cursor, a filter on the whole result, an empty result, one wine and an id that does not exist, the filter counts per type, and that a new review shows in the newest reviews, the average and the distribution |

## Wine lists

Each user has three lists of wines, and a top 4 among the favourites. All of them are public, so
they can be shown on any profile. The code is in `backend/src/lists/`, the table in the migration
`*_create-user-wine.sql`.

| List | In the interface | Enum value |
|---|---|---|
| Favourites | Heart | `FAVOURITE` |
| «Vil prøve» | Bookmark | `WANT_TO_TRY` |
| «Har prøvd» | Button «Har prøvd» | `TRIED` |

The table `user_wine` has one row per user, list and wine: `id`, `user_id`, `wine_id`, `list`,
`added_at` and `top_position` (1 to 4, only on favourites).

### Rules

| Rule | Where it is enforced |
|---|---|
| A wine is at most once on each list | `UNIQUE (user_id, list, wine_id)`. Adding it again changes nothing |
| A wine can be on several lists, such as a favourite that is also tried | No rule against it |
| A tried wine can go back on «Vil prøve», and is then on both | A choice: the user may want to taste it again, for example another vintage. Only putting a wine on «Har prøvd» moves it, not the other way. Because this is not obvious, the wine page explains it behind the button «Slik virker listene» under the list buttons (`WineListButtons.tsx`). Tested in `lists-api.db.test.ts`, `lib/wineLists.test.ts`, `WineListButtons.test.tsx` and `e2e/lists.spec.ts` |
| «Har prøvd» takes the wine off «Vil prøve» | `setWineInList` in `wine-lists.ts`, in the same transaction |
| A saved review puts the wine on «Har prøvd» | `saveReview`, in the same transaction as the review. Deleting the review keeps the wine on «Har prøvd» |
| The top 4 has at most four wines, each once, all favourites | `setTopFavourites` checks and gives a clear error. The database checks it too: `top_position BETWEEN 1 AND 4`, a unique index on `(user_id, top_position)`, and `CHECK (top_position IS NULL OR list = 'FAVOURITE')` |
| A wine taken off the favourites leaves the top 4 | The row is deleted, and its place with it. The others keep their order |
| Deleting a user or a wine deletes its rows | `ON DELETE CASCADE` |

### Schema

```graphql
enum WineList { FAVOURITE WANT_TO_TRY TRIED }
enum WineListSort { NEWEST OWN_RATING COMMUNITY_RATING NAME }

extend type User {
  wines(                                         # first <= 50
    list: WineList!
    sort: WineListSort = NEWEST
    minRating: Float                             # 0 to 5, on the shared rating
    first: Int = 24
    after: String
  ): WineConnection!
  topFavourites: [Wine!]!                                                    # in the chosen order
}
extend type Wine { myLists: [WineList!]! }                                  # [] when logged out

mutation { setWineInList(wineId: "123", list: TRIED, inList: true) { id myLists } }
mutation { setTopFavourites(wineIds: ["123", "456"]) { id topFavourites { id name } } }
```

`setWineInList` returns the wine and `setTopFavourites` returns the user, so Apollo Client updates
`myLists` and `topFavourites` in its cache without a new query. `setTopFavourites` replaces the whole
top 4 at once: send the wines in the new order, or `[]` to clear it.

| Error code | When |
|---|---|
| `UNAUTHENTICATED` | Either mutation without a logged-in user |
| `BAD_USER_INPUT` | An invalid or unknown wine id, an unknown list, an invalid cursor or one from another sort order, a `minRating` outside 0 to 5, or a top 4 that breaks the rules above. A refused top 4 keeps the old one |

Choices and why:

| Choice | Why | Alternatives considered |
|---|---|---|
| One table with a `list` column | One set of queries, indexes and tests for all three lists, and a new list is one enum value | One table per list |
| `top_position` on the favourite row | A wine leaves the top 4 when it stops being a favourite, without extra code | A separate table for the top 4 |
| `setTopFavourites` takes the whole order | One call for a drag-and-drop or keyboard reorder, and the order is always valid after it | Moving one wine at a time |
| Pages by the row id (keyset), newest first | A wine added or removed meanwhile neither skips nor repeats a wine on the next page | Offset, as for the wine search |
| `Wine.myLists` with a DataLoader per user | A page of 24 wines asks for the lists in one query | One query per wine |
| Changes to the top 4 lock the user's row (`FOR NO KEY UPDATE`) | Two changes at the same time are done one after the other instead of colliding on the unique index | Retrying on a unique violation |

### Sorting and filtering a list

`User.wines` takes a sort order and an optional lowest shared rating. The SQL is built in
`backend/src/lists/list-query.ts`, in the same way as the wine search in `wine-query.ts`.

| `sort` | Order | Ties and missing values |
|---|---|---|
| `NEWEST` (default) | Newest added first | No ties: every row has its own id |
| `OWN_RATING` | The list owner's own review, highest first | Wines the owner has not reviewed come last |
| `COMMUNITY_RATING` | The shared rating (`Wine.communityRating`), highest first | Wines without ratings come last |
| `NAME` | The wine's name, A to Z, in the database's collation | |

Every order ends with the row id, so wines with the same value come newest added first, and the
order is the same every time. `minRating` keeps only wines whose shared rating is at least that
value, in any order. Wines without ratings are left out, also with `minRating: 0`. `totalCount` counts
only the wines that match, across all pages.

```graphql
query {
  me {
    wines(list: TRIED, sort: COMMUNITY_RATING, minRating: 4, first: 24) {
      totalCount
      edges { node { id name communityRating } }
      pageInfo { hasNextPage endCursor }
    }
  }
}
```

Load the next page with the same `list`, `sort` and `minRating`, and `pageInfo.endCursor` as
`after`. A cursor from another sort order gives `BAD_USER_INPUT`, so a page can never continue
from the wrong place.

Choices and why:

| Choice | Why | Alternatives considered |
|---|---|---|
| Keyset pages for every order: the cursor holds the sort value and the row id of the last wine | A wine taken off the list while the user pages neither skips nor repeats a wine. That matters here, as the list pages remove a wine at once | Offset, as for the wine search |
| `NEWEST` keeps the plain id cursor | Pages loaded by a frontend from before the sort orders still work after a deploy | One cursor format for all orders |
| The other cursors name their order (`sort:NAME:42:Château …`, base64) | A cursor used with another order is refused instead of giving a wrong page | Trusting the frontend to send the right one |
| A missing rating sorts as 0 (`COALESCE`), below the lowest real rating (0.5) | Wines without ratings come last, and the cursor never has to compare with null | `NULLS LAST`, which a keyset condition cannot compare |
| `OWN_RATING` uses the review of the user who owns the list | It means the same on every profile, and never depends on who is asking | The rating of the logged-in user |
| Only fixed `ORDER BY` clauses, chosen by the enum value | Nothing from the request reaches the SQL. The cursor's value is a parameter, and it is checked before use | |
| No new index | The index `user_wine_list_newest` finds the user's list for every order. The orders other than `NEWEST` then sort that list in memory, which is fast for lists of a few hundred wines | An index per order, which `OWN_RATING` and `COMMUNITY_RATING` cannot use, as the values are in other tables |

Known limit: a rating can change while someone pages (a new review changes the shared rating).
The wine then moves in the order, and the next page can miss it or have it again. The frontend
leaves out a wine it already has when a page is added (`mergeWineConnection` in
`frontend/src/lib/apollo.ts`), so it is never shown twice, and a reload gives the right order.

The list pages on «Min side» use `sort` (see [«Min side»](#min-side)). `keyArgs` for
`User.wines` in `frontend/src/lib/apollo.ts` is `['list', 'sort', 'minRating']`, so each order
of a list is kept apart in the cache.

### Tests

| File | Tests |
|---|---|
| `lists/list-query.test.ts` | Without a database: the default order, the row id last in every order, the owner's rating, `minRating` in both the page and the count and its limits, an unknown order, keyset conditions with the cursor's value as a parameter, and the cursors: the plain id cursor for `NEWEST`, round trips with names that hold colons and accents, and refused cursors from another order, with invalid values or ids |
| `lists/lists-api.db.test.ts` | Through Apollo Server against PostgreSQL: login required, adding and removing twice, several lists, «Har prøvd» takes the wine off «Vil prøve», users kept apart, unknown wines and lists, pages that do not skip, each sort order one wine per page and all at once (with ties and wines without ratings, and only the owner's own reviews), `minRating` and `totalCount`, a wine taken off while paging by name, a cursor from another order, one query for `myLists` on a page of 24, the top 4 rules and order, two changes at once, the database constraints, and that a saved review marks the wine as tried |
| `demo/demo-user.db.test.ts` | The demo user: the documented password works, the data follows the rules, the averages are updated, and running it again gives the same state |

### In the frontend

The code is in `frontend/src/features/lists/`.

| Part | What it does |
|---|---|
| `lib/wineLists.ts` | The list rules, so a button can change before the API answers. The same rules as `backend/src/lists/wine-lists.ts`: change both together. Both are tested |
| `myLists` in the wine queries | The search, the landing page, the wine page, «Min side» and the list pages ask for `myLists` with each wine, so a page needs no extra request for the buttons |
| `useWineList(wineId, list)` | Returns `{ isSaved, toggle, error }`. One change at a time per wine and list, also across buttons (a heart on a card and «Favoritt» on the wine page), so two requests never arrive in the wrong order. Reads `myLists` from the cache with `useFragment`, so every button for the same wine agrees. The button changes at once (`optimisticResponse`, with the same rules as the API in `lib/wineLists.ts`), and goes back with a Norwegian message if the request fails. A visitor is sent to `/konto` and back |
| `WineListButtons` | «Favoritt», «Vil prøve» and «Har prøvd» on the wine page: toggle buttons (`aria-pressed`) with visible text, in a named group |
| `WineCardListButtons` | The heart and the bookmark on each wine card. Icons only, with the wine's name in the accessible name |
| `useMyWineList(list)` | One of the user's lists, 24 wines per page, for the list pages and the top 4 editor. It shows what the cache has at once, and always asks for a whole page too (`cache-and-network`), since «Min side» keeps only the first four of each list in the same place |
| `updateListPages` | Keeps the cached list pages in step with a change: a wine that left a list is taken out at once, and a list the wine joined is fetched again the next time it is shown, with the new wine first |
| `useLegacyWishlistImport` | Moves a «Vil prøve» list stored in the browser before login (`kk:wishlist`) to the user once, oldest first. A wine that no longer exists is skipped. The old list is only removed when every wine has been handled. The browser cannot know whose list it was, so on a shared computer it goes to the first user who logs in. It only covers lists from before login came, so we accept that |

Frontend tests: `lib/wineLists.test.ts`, `features/lists/**/*.test.ts(x)`,
`features/my/**/*.test.ts(x)`, and `e2e/lists.spec.ts` and `e2e/profile.spec.ts`, which run the whole
flow against the fake API in `e2e/support/fakeApi.ts`. It remembers the lists and the top 4.

### «Min side»

The code is in `frontend/src/features/my/`. Every page is behind `RequireAuth`.

| Address | What it shows |
|---|---|
| `/mine` | «Min side»: the username and «Medlem siden …», the top 4, the four newest wines on each list with «Se alle», and the four newest reviews. All in one request (`MyProfile`) |
| `/mine/favoritter`, `/mine/vil-prove`, `/mine/har-provd` | One whole list, 24 at a time with «Last inn flere». «Sorter etter»: «Sist lagt til» (the default), «Din dom», «Best vurdert» or «Navn A–Å», in the URL as `?sortering=din-dom`, `best-vurdert` or `navn`. An unknown list shows «Fant ikke listen» |
| `/mine/dommer` | All the user's reviews, «Nyeste først» or «Eldste først» (`?sortering=eldste` in the URL), 10 at a time. «Søk i dommene dine» finds reviews by the wine's name or a word in the comment (`?q=` in the URL, as on the search page), and the live region says how many it found |

| Part | What it does |
|---|---|
| `useMyProfile` | The `MyProfile` query. The lists in it are stored by name (`User.wines` with `keyArgs: ['list', 'sort', 'minRating']`, without a sort), so they are the same ones the list pages show in the default order, and a button on a card updates both. While a list is fetched again, the page keeps what it had (`previousData`) |
| `useDebouncedUrlText` | The search field on `/mine/dommer` and on the search page: the text is in state while the user types, and goes to the URL (with `replace`) after a 300 ms pause, or at once on Enter. The query reads only the URL. Each page says where in the URL its text goes, and keeps its other params. When the URL changes from outside (a link, the back button), the field follows it; when the hook's own change arrives late, the field keeps what the user has typed since |
| `listSort.ts` | The orders of the list pages, their labels and their values in `?sortering=`. A missing or unknown value is «Sist lagt til». `useMyWineList` leaves out `NEWEST`, the API's default, so that order shares the cache with «Min side». A change of order replaces the history entry, so the back button leaves the page, as on `/mine/dommer`. `updateListPages` changes every order of a list: a wine taken off goes from all of them, and a list a wine joined is fetched again in every order |
| `TopFavourites` | The top 4 in its own frame: always four numbered places, «Ledig plass» for a free one, and «Endre topp 4» when the user has favourites |
| `TopFavouritesEditor` | Choosing the top 4 with buttons only (no drag and drop): «Flytt opp», «Flytt ned», «Ta ut» and «Legg til», named with the wine («Flytt opp Origem Merlot»). Each change is read out in a live region, and focus stays on the button or moves to the nearest one when it is gone. Nothing is saved before «Lagre topp 4». The answer from `setTopFavourites` is the user, so «Min side» updates from it without a new request |
| `topFavouritesDraft.ts` | The steps of the editor as pure functions, with at most four wines, the same limit as the API |
| `ReviewItem` | One review: the wine, the stars, «Gitt …» and «· endret …» when it was saved again later |
| `useRemovalMessage` | When a wine taken off a list disappears from the page, says so in a live region and moves focus to the list's heading |

Known limits, on purpose: when a wine is taken off a list on «Min side», the preview shows one wine
fewer until the page is loaded again (fetching the list again would also reset «Last inn flere» on
the list pages). «Min side» shows changes made in another tab or device after a reload. Changes in
«Endre topp 4» are lost when the user leaves the page without saving.

## Demo user

`npm run db:seed:demo` in `backend/` creates the user **`demo`** with the password **`kork-og-krone`**,
so the profile features can be tried without registering and filling in lists first. It has six
favourites with a top 4, five wines on «Vil prøve», seven on «Har prøvd» and five reviews, all on the
14 wines with the most ratings.

`loginAsDemo` logs in as this user without a password: the button «Logg inn som demobruker» on
`/konto`. Wrong passwords never pause the demo user, so nobody can lock the graders out. Its sessions
last 24 hours instead of 30 days, both with `loginAsDemo` and with the password, and at most the 1000 newest
are kept (`DEMO_SESSION_HOURS` and `DEMO_MAX_SESSIONS` in `backend/src/auth/config.ts`).

Running it again resets the user to the same state, also the password. The password is public, so the
account must never hold anything private. Run it after `db:migrate` and a wine import, also on the VM.
The code is in `backend/src/demo/demo-user.ts`.

## Database tests

The tests in `*.db.test.ts` run against a separate test database, so they never touch real data.
They only remove the rows they create. `backend/vitest.config.mts` points `DATABASE_URL` at
`TEST_DATABASE_URL` while the tests run, so the database in `backend/.env` is never used by a test.
Create the test database once:

```bash
createdb --owner=vinmonopolet_app vinmonopolet_test   # see docs/database.md for -h/-U on Windows
cd backend
DATABASE_URL=postgresql://vinmonopolet_app:PASSWORD@localhost:5432/vinmonopolet_test npm run db:migrate
```

The migration uses `DATABASE_URL`, so it is set to the test database for this one command. The
variable set in the command wins over the one in `backend/.env`. On Windows PowerShell, which does
not understand `NAME=value command`, set it first and remove it afterwards, so the next migration
goes to your own database again:

```powershell
$env:DATABASE_URL="postgresql://vinmonopolet_app:PASSWORD@localhost:5432/vinmonopolet_test"
npm run db:migrate
Remove-Item Env:DATABASE_URL
```

Run the same command for the test database every time you pull a new migration.

Then run all tests, including the database tests:

```bash
TEST_DATABASE_URL=postgresql://vinmonopolet_app:PASSWORD@localhost:5432/vinmonopolet_test npm test
```

On Windows PowerShell, set the variable first: `$env:TEST_DATABASE_URL="postgresql://..."`, then `npm test`.

## End-to-end tests with the backend

The Playwright tests in `frontend/e2e/` stub the API. The tests in `frontend/e2e-api/` do not: a
click in the browser goes through the frontend, GraphQL and the backend to PostgreSQL and back. They
use the same test database as the database tests above:

```bash
cd frontend
TEST_DATABASE_URL=postgresql://vinmonopolet_app:PASSWORD@localhost:5432/vinmonopolet_test npm run e2e:api
```

Without `TEST_DATABASE_URL` the tests are skipped. `npm run check -- --e2e` from the repository root
runs them too.

Playwright starts its own backend on port 3101 and its own frontend on port 4174
(`frontend/playwright.api.config.ts`), so your dev servers can keep running, and the tests never use
the database in `backend/.env`. Before the tests, the backend runs the migrations, loads the 100
wines in `backend/data/xwines-test`, and deletes the users from earlier runs. Every test makes its
own user with a name that starts with `e2e_`, so the tests can run at the same time.

See [manual testing](manual-testing.md) for how to test users and user data by hand.
