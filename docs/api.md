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
```

Citation: de Azambuja, R.X.; Morais, A.J.; Filipe, V. X-Wines: A Wine Dataset for
Recommender Systems and Machine Learning. Big Data Cogn. Comput. 2023, 7, 20.
https://doi.org/10.3390/bdcc7010020

## Queries

- `wines(search, filter, sort, first, after)`: search, filter and sort the whole catalog.
  Returns `totalCount`, `edges { cursor node }` and `pageInfo { hasNextPage endCursor }`.
  Pass `pageInfo.endCursor` as `after` to load the next page. `first` is at most 50.
- `wine(id)`: one wine, or `null` if it does not exist.
- `filterOptions(search, filter)`: values for the filter panel with the number of wines per value.
  The counts follow the search and the filters in the other groups, but not the group's own filter:
  with `Red` selected, `White` still shows what it would add. `grapes` and `harmonize` return the 40
  most common values. Only the requested groups are counted.

Search is case and accent insensitive and matches name, winery, region and grapes.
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

A user's reviews are a field on `User`, newest first, with the same pages as the wine search.
Reviews are public, so the field is meant for other users' profiles as well:

```graphql
query MyReviews($after: String) {
  me {
    reviews(first: 10, after: $after) {
      totalCount
      edges { node { rating comment updatedAt wine { id name } } }
      pageInfo { hasNextPage endCursor }
    }
  }
}
```

| Error code | When |
|---|---|
| `UNAUTHENTICATED` | `saveReview` or `deleteReview` without a valid session |
| `BAD_USER_INPUT` | A rating that is not 0.5–5 in half stars, a too long comment, an unknown wine, or an invalid cursor |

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
mutation Logout { logout }
```

| Error code | When | Extensions |
|---|---|---|
| `BAD_USER_INPUT` | Registration with an invalid username or password | `field` (`username` or `password`) and `reason` (`USERNAME_TOO_SHORT`, `USERNAME_TOO_LONG`, `USERNAME_INVALID_CHARACTERS`, `PASSWORD_TOO_SHORT`, `PASSWORD_TOO_LONG`) |
| `USERNAME_TAKEN` | Registration, also with other casing | `field: "username"` |
| `INVALID_CREDENTIALS` | Wrong username or password | |
| `TOO_MANY_ATTEMPTS` | Too many failed logins for the username | |
| `UNAUTHENTICATED` | A field that needs a logged-in user, called without one | |

Usernames are trimmed and lowercased. Passwords need 8 to 128 characters and are never trimmed.

### Adding a feature that needs a logged-in user

In the resolver, call `requireUser()` on the context and use the returned id:

```ts
async addFavourite(_parent: unknown, args: { wineId: string }, { auth }: Context) {
    const user = await auth.requireUser(); // throws UNAUTHENTICATED
    // INSERT INTO favourite (user_id, wine_id) VALUES ($1, $2) with user.id
}
```

Never take a user id from the arguments: the user is always the one in the session.
In the frontend, put the page under `<RequireAuth>` in `App.tsx`, and read the user with
`useAuthenticatedUser()`.

### Tests

| File | Tests |
|---|---|
| `auth/password.test.ts`, `session-token.test.ts`, `cookies.test.ts`, `credentials.test.ts`, `rate-limit.test.ts` | The building blocks one by one |
| `auth/auth-service.test.ts` | Register, login, logout and session expiry with an in-memory store |
| `auth/auth-api.test.ts` | Real GraphQL requests through Apollo Server, with a fake browser that keeps the cookie: two browsers, logout, forged cookies, error codes, and that no field exposes the password hash |
| `auth/user-store.db.test.ts` | The SQL against PostgreSQL. Skipped unless `TEST_DATABASE_URL` is set |
| `review-api.db.test.ts` | Reviews through Apollo Server against PostgreSQL, with one fake browser per user: login required, one review per user and wine, users cannot see or delete each other's reviews, the average follows at once, old anonymous reviews, and `User.reviews` with pages. Skipped unless `TEST_DATABASE_URL` is set |

## Database tests

The tests in `*.db.test.ts` run against a separate test database, so they never touch real data.
They only remove the rows they create. `backend/vitest.config.ts` points `DATABASE_URL` at
`TEST_DATABASE_URL` while the tests run, so the database in `backend/.env` is never used by a test.
Create the test database once:

```bash
createdb --owner=vinmonopolet_app vinmonopolet_test   # see docs/database.md for -h/-U on Windows
cd backend
DATABASE_URL=postgresql://vinmonopolet_app:PASSWORD@localhost:5432/vinmonopolet_test npm run db:migrate
```

Then run all tests, including the database tests:

```bash
TEST_DATABASE_URL=postgresql://vinmonopolet_app:PASSWORD@localhost:5432/vinmonopolet_test npm test
```

On Windows PowerShell, set the variable first: `$env:TEST_DATABASE_URL="postgresql://..."`, then `npm test`.
Run the migration again after pulling a new migration.

See [manual testing](manual-testing.md) for how to test users and user data by hand.
