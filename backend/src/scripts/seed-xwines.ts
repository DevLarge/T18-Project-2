// Loads X-Wines CSV files into the database. Meant for the Test and Slim versions.
// Usage: tsx src/scripts/seed-xwines.ts <wines.csv> <ratings.csv>
// Safe to run more than once: existing wines are updated, existing ratings are skipped.
import { readFileSync } from 'node:fs';
import { parseCsv } from '../csv';
import { pool } from '../db';
import { parseNumber, parseTextList, parseYearList, toSearchText } from '../xwines-parse';

const BATCH_SIZE = 1000;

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

// Calculated once here, so sorting by rating never has to count all ratings.
const UPDATE_COMMUNITY_STATS = `
    UPDATE wine SET
    community_avg = stats.avg_rating,
    community_count = stats.rating_count
    FROM (
    SELECT wine_id, round(avg(rating), 2) AS avg_rating, count(*) AS rating_count
    FROM community_rating
    GROUP BY wine_id
    ) AS stats
    WHERE wine.id = stats.wine_id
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

async function insertInBatches(sql: string, rows: object[]) {
    for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    await pool.query(sql, [JSON.stringify(rows.slice(start, start + BATCH_SIZE))]);
    }
}

async function main() {
    const [winesFile, ratingsFile] = process.argv.slice(2);
    if (!winesFile || !ratingsFile) {
    throw new Error('Usage: seed-xwines <wines.csv> <ratings.csv>');
    }

    const wines = parseCsv(readFileSync(winesFile, 'utf8')).map(toWineRow);
    const ratings = parseCsv(readFileSync(ratingsFile, 'utf8')).map(toRatingRow);

    await insertInBatches(UPSERT_WINES, wines);
    console.log(`Saved ${wines.length} wines.`);
    await insertInBatches(INSERT_RATINGS, ratings);
    console.log(`Saved ${ratings.length} ratings.`);
    await pool.query(UPDATE_COMMUNITY_STATS);
    console.log('Updated average ratings.');
}

main()
    .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    })
    .finally(() => pool.end());