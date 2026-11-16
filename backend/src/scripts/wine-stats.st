// Prints a summary of what is in the catalog. Handy for checking an import.
// Usage: tsx src/scripts/wine-stats.ts
import { pool } from '../db';

interface Totals {
    wines: number;
    ratings: number;
    countries: number;
    wineries: number;
    grapes: number;
    regions: number;
    average: number;
    database_size: string;
}

const TOTALS = `
    SELECT
    (SELECT count(*) FROM wine)                                 AS wines,
    (SELECT count(*) FROM community_rating)                     AS ratings,
    (SELECT count(DISTINCT country) FROM wine)                  AS countries,
    (SELECT count(DISTINCT winery_name) FROM wine)              AS wineries,
    (SELECT count(DISTINCT region_name) FROM wine)              AS regions,
    (SELECT count(DISTINCT grape) FROM wine, unnest(grapes) AS grape) AS grapes,
    (SELECT round(avg(rating), 2) FROM community_rating)        AS average,
    pg_size_pretty(pg_database_size(current_database()))        AS database_size
`;

const BY_TYPE = `
    SELECT type, count(*) AS wines, round(avg(community_avg), 2) AS average
    FROM wine
    WHERE community_avg IS NOT NULL
    GROUP BY type
    ORDER BY wines DESC
`;

const TOP_COUNTRIES = `
    SELECT country, count(*) AS wines, round(avg(community_avg), 2) AS average
    FROM wine
    WHERE country IS NOT NULL AND community_avg IS NOT NULL
    GROUP BY country
    ORDER BY wines DESC
    LIMIT 10
`;

const TOP_GRAPES = `
    SELECT grape, count(*) AS wines
    FROM wine, unnest(grapes) AS grape
    GROUP BY grape
    ORDER BY wines DESC
    LIMIT 10
`;

/** The best rated wines that enough people have rated for the average to mean something. */
const BEST_RATED = `
    SELECT name, winery_name, country, community_avg AS average, community_count AS ratings
    FROM wine
    WHERE community_count >= 100
    ORDER BY community_avg DESC, community_count DESC
    LIMIT 10
`;

const RATINGS_PER_YEAR = `
    SELECT extract(year FROM rated_at)::int AS year, count(*) AS ratings
    FROM community_rating
    GROUP BY year
    ORDER BY year
`;

function heading(text: string): void {
    console.log(`\n${text}`);
    console.log('-'.repeat(text.length));
}

async function rows<T extends object>(sql: string): Promise<T[]> {
    return (await pool.query<T>(sql)).rows;
}

async function main(): Promise<void> {
    const [totals] = await rows<Totals>(TOTALS);

    heading('Catalog');
    console.log(`Wines:        ${Number(totals.wines).toLocaleString('en')}`);
    console.log(`Ratings:      ${Number(totals.ratings).toLocaleString('en')}`);
    console.log(`Countries:    ${totals.countries}`);
    console.log(`Regions:      ${Number(totals.regions).toLocaleString('en')}`);
    console.log(`Wineries:     ${Number(totals.wineries).toLocaleString('en')}`);
    console.log(`Grapes:       ${totals.grapes}`);
    console.log(`Average:      ${totals.average} of 5`);
    console.log(`Database:     ${totals.database_size}`);

    heading('Wines by type');
    console.table(await rows(BY_TYPE));

    heading('Countries with most wines');
    console.table(await rows(TOP_COUNTRIES));

    heading('Most common grapes');
    console.table(await rows(TOP_GRAPES));

    heading('Best rated wines (at least 100 ratings)');
    console.table(await rows(BEST_RATED));

    heading('Ratings per year');
    console.table(await rows(RATINGS_PER_YEAR));
}

main()
    .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    })
    .finally(() => pool.end());