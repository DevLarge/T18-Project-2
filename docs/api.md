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

`npm test` in `backend/` runs the unit tests for parsing and query building.

## Student reviews

A review is 0.5 to 5 in half stars and an optional comment (max 500 characters).
There is no login yet, so the frontend creates a random UUID once (`crypto.randomUUID()`, or random bytes on plain HTTP, where `randomUUID` does not exist),
stores it in localStorage and sends it as `userId`. Treat it like a password: the API never
returns it, reviews are shown with a display name such as "Student #12". Every student gets their own number the first time they save a review, so two students never share a name.

Each user has one review per wine. Saving again replaces the old review, including the comment.

 Student reviews count in `communityRating` and `communityRatingCount` on every wine, together with the X-Wines ratings. The average is calculated again every time a review is saved or deleted, so sorting and filtering by rating also follow the students. `ratingDistribution` gives how many gave each score, for example to draw a bar chart on the wine page.

```graphql
mutation SaveReview($input: ReviewInput!) {
  saveReview(input: $input) { id rating comment author updatedAt }
}

query WineReviews($id: ID!) {
  wine(id: $id) {
    studentRating { average count }
    ratingDistribution { rating count }
    reviews(first: 10) { id rating comment author updatedAt }
  }
}

query MyReview($wineId: ID!, $userId: ID!) {
  myReview(wineId: $wineId, userId: $userId) { rating comment }
}

query RecentReviews {
  recentReviews(first: 5) { id rating comment author createdAt wine { id name type } }
}

mutation DeleteReview($wineId: ID!, $userId: ID!) {
  deleteReview(wineId: $wineId, userId: $userId)
}
```

Invalid input (a rating outside 1–5, a too long comment, an unknown wine) gives an error
with the code `BAD_USER_INPUT` and a message that can be shown to the user.
`first` is limited to 50.

`studentRating`, `reviews` and `Review.wine` are loaded in batches with DataLoader, so a page of wines runs one query per field instead of one per wine.