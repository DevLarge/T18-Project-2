import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      // Tests never use the database in backend/.env. db.ts reads DATABASE_URL when it is
      // imported, and a variable that is already set wins over the .env file. The *.db.test.ts
      // files use TEST_DATABASE_URL, and are skipped without it (see docs/api.md).
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://localhost/not-used-in-tests',
    },
    // `npm run test:coverage`. The numbers are only complete with TEST_DATABASE_URL set: without
    // it the *.db.test.ts files are skipped, and the code that talks to PostgreSQL is not run.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Not counted: the tests and their helpers, and the files that only start something
      // (the server and the command-line scripts), like src/main.tsx in the frontend.
      exclude: ['src/**/*.test.ts', 'src/test/**', 'src/server.ts', 'src/scripts/**'],
    },
  },
});
