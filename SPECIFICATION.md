# Specification – Kork & Krone
## Product
We're going to develop a Vinmonopolet inspired website to search for drinks, built with the student in mind.
We're planning features for sorting drinks by price, alchohol per krone and other fun but relevant features for students that Vinmonopolet wouldn't have.

The data we're using comes from Vinmonopolets API solution. We'll be importing the API data into our own database.

The application will be built using vanilla React that interacts with the backend using GraphQL and Apollo for state management.
Our backend will be running Nodejs, while our database will be PostgreSQL. 
SQL is an industry-standard and includes built in filtering and search functionality that's highly efficient which'll help us build a fast and dynamic web application.

The data will be displayed page-wise and filtered by categories and ranges. We've created some mockups at the bottom of this document.
We'll display the drinks on a results-page, as well as a more detailed page with reviews and more information about the specific drinks.

## Technical
### Frontend
Vanilla React setup with Vite
```
npm create vite@latest
```
Apollo Client is used for state management since it works closely with GraphQL.
GraphQL as the API layer between frontend and backend.

### Backend
Node.js v24.1.0
Database: *PostgreSQL*

#### How we fetch the data
PostgreSQL. Import the entire database from Vinmonopolet into the VM backend.
From there, we use GraphQL in the code to fetch data, etc.
Data should be filtered when we fetch the result, i.e. in the backend, not in the frontend! SQL queries will be useful here.
API

## Development and collaboration

### Git is used for all development work
* 1 issue per task
* Each issue gets its own branch.
* Pull requests to bring changes from a branch into the main branch.
* Merging branches and closing issues must be done by someone other than the main owner of the code. Co-authoring does not block merging of branches.
* Prettier must be run before every pull request.
Run Prettier:
```
npm run format
```

### Specific technical requirements
* Scalable. Must be able to search across millions of data rows. Remember pagination etc.
* Search function. Fetches data once you've paused typing (debounce)
    * Don't fetch data too often. Search cooldown
* Caching, for efficiency; jumping back and forth between pages should work smoothly.
    * Local state management?
* Flexible search options. Doesn't need to be case-sensitive, can search single words, names, etc.
    * Suggestion: FTS5 for SQLite / SQL full-text search?
* Store things in the backend. Not quite sure what, they just want to test that a user can send data to the backend -> update the frontend.
* Dynamic loading / browsing. IMPORTANT requirement. Return N results, etc. Offset-based, cursor-based.
* Filtering. Search first, then filter to narrow down. The paging mechanism must work together with filtering. And don't let the user end up with 0 results -> bad user experience.
* Sorting of the dataset, different types.

Things to keep in mind:
* Don't forget user selections after reload -> session storage, local storage.
* The count available for each category, so the user gets a good experience and knows what they're getting into.

### Extra Snacks:
* APK (Alcohol per krone)
* Semantic search for the dynamic search engine.

## Sketches

### Product page with reviews

![Sketch of product page with reviews](./Produktside%20med%20anmeldelser.png)

### Search results

![Sketch of search results page](./S%C3%B8keresultat.png)