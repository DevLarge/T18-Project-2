# Tasks

Kork & Krone will help students search Vinmonopolet products and compare drinks.
The product catalog will come from a one-time API import into our own PostgreSQL database.
The application will then read product data through our backend.

The planned stack is React/TypeScript with Vite, Apollo Client, GraphQL, Node.js,
and PostgreSQL. The current backend uses JavaScript, Express, and `pg`.

## Catalog

- [ ] Import product data from Vinmonopolet into PostgreSQL.
- [ ] Add a GraphQL API and Apollo Client.
- [ ] Add search results and a product page with details and reviews.
- [ ] Support case-insensitive searches for words and product names.
- [ ] Debounce search requests and avoid repeated requests.
- [ ] Return a limited number of results with offset or cursor pagination.
- [ ] Cache results so users can move between pages efficiently.
- [ ] Filter search results by categories and ranges.
- [ ] Show available result counts for each category and avoid filters that produce empty results.
- [ ] Keep pagination consistent with search and filters.
- [ ] Sort the complete result set by price, name, alcohol percentage, and other relevant fields.
- [ ] Perform search, filtering, sorting, and pagination in the backend/database.
- [ ] Support searches across millions of rows without loading all rows into the frontend.

## Reviews and usability

- [ ] Let users submit reviews or ratings through the backend.
- [ ] Store submissions persistently and show updated results in the frontend.
- [ ] Keep search, filter, and sorting choices after a page reload.
- [ ] Make the interface accessible.
- [ ] Limit unnecessary requests and resource use.

## Optional ideas

- Alcohol per krone (APK), calculated from price, volume, and alcohol percentage.
- Semantic search.

## Sketches

Product page with reviews:

![Product page with reviews](../Produktside%20med%20anmeldelser.png)

Search results:

![Search results](../S%C3%B8keresultat.png)
