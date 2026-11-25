// Removes the users the end-to-end tests made in an earlier run, with their reviews and lists.
// Usage: npm run db:e2e:clean. Playwright runs it against the test database before the tests
// (see frontend/playwright.api.config.ts). It only touches usernames that start with "e2e_".
import { pool } from '../db';

async function main() {
  const { rowCount } = await pool.query(
    String.raw`DELETE FROM app_user WHERE username LIKE 'e2e\_%'`,
  );
  console.log(`Deleted ${rowCount ?? 0} users from earlier end-to-end runs.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
