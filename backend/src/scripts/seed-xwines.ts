// Loads X-Wines CSV files into the database: the Test, Slim or Full version.
// Usage: tsx src/scripts/seed-xwines.ts <wines.csv> <ratings.csv>
// Safe to run more than once: existing wines are updated, existing ratings are skipped.
//
// The wines file is small enough to read at once. The ratings file is not: the Full
// version has 21 million rows and is larger as one string than Node allows, so it is
// read line by line and sent to the database in batches.
import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { parseCsv, splitCsvLine } from '../csv';
import { pool } from '../db';
import { parseNumber, parseTextList, parseYearList, toSearchText } from '../xwines-parse';
import { UPDATE_ALL_RATING_STATS } from '../rating-stats';

const WINE_BATCH_SIZE = 1000;
const RATING_BATCH_SIZE = 5000;
/** How often the import reports progress, in rows. */
const PROGRESS_EVERY = 500_000;

const UPSERT_WINES = `
    INSERT INTO wine (id, name, type, elaborate, grapes, harmonize, abv, body, acidity,
    country_code, country, region_id, region_name, winery_id, winery_name, website,
    vintages, search_text)
    SELECT id, name, type, elaborate, grapes, harmonize, abv, body, acidity,
    country_code, country, region_id, region_name, winery_id, winery_name, website,
    vintages, search_text
    FROM jsonb_to_recordset($1::jsonb) AS incoming(
    id integer, name text, type text, elaborate text, grapes text[], harmonize text[],
    abv numeric, body text, acidity text, country_code text, country text,
    region_id integer, region_name text, winery_id integer, winery_name text,
    website text, vintages integer[], search_text text)
    ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name, type = EXCLUDED.type, elaborate = EXCLUDED.elaborate,
    grapes = EXCLUDED.grapes, harmonize = EXCLUDED.harmonize, abv = EXCLUDED.abv,
    body = EXCLUDED.body, acidity = EXCLUDED.acidity, country_code = EXCLUDED.country_code,
    country = EXCLUDED.country, region_id = EXCLUDED.region_id,
    region_name = EXCLUDED.region_name, winery_id = EXCLUDED.winery_id,
    winery_name = EXCLUDED.winery_name, website = EXCLUDED.website,
    vintages = EXCLUDED.vintages, search_text = EXCLUDED.search_text
`;

const INSERT_RATINGS = `
    INSERT INTO community_rating (id, wine_id, user_id, vintage, rating, rated_at)
    SELECT id, wine_id, user_id, vintage, rating, rated_at
    FROM jsonb_to_recordset($1::jsonb) AS incoming(
    id integer, wine_id integer, user_id integer, vintage integer,
    rating numeric, rated_at timestamp)
    ON CONFLICT (id) DO NOTHING
`;

function toWineRow(row: Record<string, string>) {
    const grapes = parseTextList(row.Grapes);
    return {
    id: Number(row.WineID),
    name: row.WineName,
    type: row.Type,
    elaborate: row.Elaborate || null,
    grapes,
    harmonize: parseTextList(row.Harmonize),
    abv: parseNumber(row.ABV),
    body: row.Body || null,
    acidity: row.Acidity || null,
    country_code: row.Code || null,
    country: row.Country || null,
    region_id: parseNumber(row.RegionID),
    region_name: row.RegionName || null,
    winery_id: parseNumber(row.WineryID),
    winery_name: row.WineryName || null,
    website: row.Website || null,
    vintages: parseYearList(row.Vintages),
    search_text: toSearchText(row.WineName, row.WineryName, row.RegionName, ...grapes),
    };
}

function toRatingRow(row: Record<string, string>) {
    return {
    id: Number(row.RatingID),
    wine_id: Number(row.WineID),
    user_id: Number(row.UserID),
    vintage: parseNumber(row.Vintage), // "N.V." becomes null
    rating: Number(row.Rating),
    rated_at: row.Date,
    };
}

async function insertInBatches(sql: string, rows: object[], size: number) {
    for (let start = 0; start < rows.length; start += size) {
    await pool.query(sql, [JSON.stringify(rows.slice(start, start + size))]);
    }
}

/** Reads the ratings file line by line, so only one batch is in memory at a time. */
async function importRatings(file: string): Promise<number> {
    const lines = createInterface({
    input: createReadStream(file, 'utf8'),
    crlfDelay: Infinity,
    });

    let header: string[] | null = null;
    let batch: object[] = [];
    let total = 0;
    let reported = 0;

    for await (const line of lines) {
    if (line.trim() === '') continue;

    const cells = splitCsvLine(line);
    if (!header) {
        header = cells.map((name) => name.replace(/^\uFEFF/, ''));
        continue;
    }

    batch.push(toRatingRow(Object.fromEntries(header.map((name, i) => [name, cells[i] ?? '']))));

    if (batch.length >= RATING_BATCH_SIZE) {
        await pool.query(INSERT_RATINGS, [JSON.stringify(batch)]);
        total += batch.length;
        batch = [];
        if (total - reported >= PROGRESS_EVERY) {
        reported = total;
        console.log(`  ${total.toLocaleString('en')} ratings …`);
        }
    }
    }

    if (batch.length > 0) {
    await pool.query(INSERT_RATINGS, [JSON.stringify(batch)]);
    total += batch.length;
    }

    return total;
}

/** Seconds since `start`, with one decimal. */
function secondsSince(start: number): string {
    return `${((Date.now() - start) / 1000).toFixed(1)} s`;
}

async function main() {
    const [winesFile, ratingsFile] = process.argv.slice(2);
    if (!winesFile || !ratingsFile) {
    throw new Error('Usage: seed-xwines <wines.csv> <ratings.csv>');
    }

    const wineStart = Date.now();
    const wines = parseCsv(readFileSync(winesFile, 'utf8')).map(toWineRow);
    await insertInBatches(UPSERT_WINES, wines, WINE_BATCH_SIZE);
    console.log(`Saved ${wines.length} wines in ${secondsSince(wineStart)}.`);

    const ratingStart = Date.now();
    const ratings = await importRatings(ratingsFile);
    console.log(`Saved ${ratings} ratings in ${secondsSince(ratingStart)}.`);

    const statsStart = Date.now();
    await pool.query(UPDATE_ALL_RATING_STATS);
    console.log(`Updated average ratings in ${secondsSince(statsStart)}.`);
}

main()
    .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    })
    .finally(() => pool.end());