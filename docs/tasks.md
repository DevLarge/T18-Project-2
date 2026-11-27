# Tasks

Kork & Krone lets students search wines, compare their own star ratings with what the wine community thinks,and keep a list of wines they want to try.
The catalog comes from the [X-Wines](https://github.com/rogerioxavier/X-Wines) dataset, imported into our own PostgreSQL database.
The frontend reads it through our GraphQL backend.

We first planned to use Vinmonopolet's product data, but the API gave too little data.
See the [API documentation](api.md) for why we switched.

The stack is React/TypeScript with Vite and Apollo Client, and a Node.js/TypeScript backend with
Apollo Server and PostgreSQL.

## Catalog

- [x] Import the X-Wines dataset into PostgreSQL.
- [x] Add a GraphQL API and Apollo Client.
- [x] Add search results and a wine page with details.
- [x] Support case-insensitive searches for words and wine names.
- [x] Debounce search requests and avoid repeated requests.
- [x] Return a limited number of results at a time, with "load more".
- [x] Cache results so users can move between pages efficiently.
- [x] Filter search results by categories and ranges.
- [x] Show result counts for each filter value.
- [x] Keep pagination consistent with search and filters.
- [x] Sort the complete result set by rating, name and alcohol percentage.
- [x] Perform search, filtering, sorting and pagination in the backend/database.
- [x] Test with the Full dataset (100 000 wines, 21 million ratings) to show that it scales.

## Reviews and usability

- [x] Let users submit reviews through the backend (0.5 to 5 stars in half steps, and an optional comment).
- [x] Store reviews persistently in the database.
- [x] Show reviews and the student average in the frontend, updated right after saving.
- [x] Keep search, filter and sorting choices after a page reload.
- [x] Make the interface accessible (WCAG 2.1 AA).
- [x] Limit unnecessary requests and resource use.
- [x] A «Har prøvd» list for wines the user has tasted, next to the «Vil prøve» list.
- [x] Search suggestions while typing, on the landing page.

## Sketches

These are early drafts from before we switched to X-Wines, so they show Vinmonopolet prices, beer and spirits,
and a different colour scheme. The app has since got its own design, but the layout of the search results
and the wine page still follows them.

Wine page with reviews:

![Wine page with reviews](sketches/product-page.png)

Search results:

![Search results](sketches/search-results.png)