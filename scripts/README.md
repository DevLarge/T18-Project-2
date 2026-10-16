# Vinmonopolet product import

This Node.js script imports the product catalog into PostgreSQL. The application
can then query its own database without calling Vinmonopolet for each search.
Requires Node.js 24 or newer and the backend dependencies (`npm ci --prefix backend`).

## Configure

On a new checkout, copy `.env.example` to `.env` in this folder. Paste one of your
subscription keys into `VINMONOPOLET_API_KEY`. Both primary and secondary keys work;
only one is needed. `.env` is ignored by Git.

The script loads `scripts/.env`, then uses `backend/.env` for any missing settings.
Set `DATABASE_URL` in `scripts/.env` to choose a different database. Shell environment
variables take priority over both files.

## Run

From the repository root, validate the API responses without writing to PostgreSQL:

```bash
npm run import:products --prefix scripts -- --dry-run
```

Import the catalog:

```bash
npm run import:products --prefix scripts
```

The script creates a `products` table with `product_id`, `product_name`, `raw_data`
(JSONB), and `imported_at`. It retains every returned field in `raw_data`; the public
response schema currently documents only the ID, short name, and last-change fields.
Price, alcohol percentage, and volume columns should be mapped once the fields available
to your subscription have been confirmed. This endpoint covers the basic, one lot,
test, and ordering ranges, rather than every possible Vinmonopolet assortment.

Products are fetched in pages and upserted by product ID. Rerunning updates existing
products without creating duplicates or deleting rows. If a run fails, previous pages
remain saved; rerun the command to complete the import. Run one import at a time.

For a later refresh, supply a date (use an overlapping date to avoid missing changes):

```bash
npm run import:products --prefix scripts -- --changed-since=2026-10-15
```

An incremental response also includes products removed from those ranges. The script
stores their returned data without deleting rows. Application handling of removed
products depends on the status fields your subscription provides.

Requests are sequential and spaced at least 1.1 seconds apart. The client retries
temporary network/server errors and honors `Retry-After` up to one minute; longer
quota waits stop the job. A run stops before 4000 requests. The daily quota is shared
with other runs and consumers of the subscription, so avoid repeatedly running full imports.
`--dry-run` uses the API quota too.

Run the offline importer tests with `npm test --prefix scripts`.

Official references: [product API](https://api.vinmonopolet.no/api-details#api=products&operation=GET_DETAILS_NORMAL)
and [subscription key setup](https://api.vinmonopolet.no/).
The product API documents updates around 05:45 CET, 60 calls/minute, and 4000/day.
The script uses the documented `Ocp-Apim-Subscription-Key` header.
