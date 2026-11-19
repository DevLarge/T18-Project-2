import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        env: {
            // Tests never use the database in backend/.env. db.ts reads DATABASE_URL when it is
            // imported, and a variable that is already set wins over the .env file. The *.db.test.ts
            // files use TEST_DATABASE_URL, and are skipped without it (see docs/api.md).
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://localhost/not-used-in-tests',
        },
    },
});
