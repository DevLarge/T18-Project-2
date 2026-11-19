// Creates the demo user, or resets it. Usage: npm run db:seed:demo (after db:migrate and a wine import).
// The username and password are in demo-user.ts and in the README.
import { pool, withTransaction } from '../db';
import { DEMO_PASSWORD, DEMO_USERNAME, DEMO_WINE_COUNT, seedDemoUser } from '../demo/demo-user';

async function main() {
    // Well-known wines make a better demo: the ones with the most ratings. Ties by id, so the
    // choice is the same each time on the same data.
    const { rows } = await pool.query<{ id: number }>(
        'SELECT id FROM wine WHERE community_count > 0 ORDER BY community_count DESC, id LIMIT $1',
        [DEMO_WINE_COUNT],
    );
    if (rows.length < DEMO_WINE_COUNT) {
        throw new Error(
            `Found ${rows.length} rated wines, need ${DEMO_WINE_COUNT}. Import wines first (docs/setup.md).`,
        );
    }

    await withTransaction((client) => seedDemoUser(client, { wineIds: rows.map((row) => row.id) }));
    console.log(`Demo user ready. Username: ${DEMO_USERNAME}  Password: ${DEMO_PASSWORD}`);
}

main()
    .catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
