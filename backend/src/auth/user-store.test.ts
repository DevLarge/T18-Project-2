// What the store does with answers a real database does not give. The SQL itself is tested
// against PostgreSQL in user-store.db.test.ts.
import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { createPgUserStore } from './user-store';

describe('createPgUserStore without a row count from the driver', () => {
  // pg types rowCount as number | null.
  const pool = { query: async () => ({ rows: [], rowCount: null }) } as unknown as Pool;
  const store = createPgUserStore(pool);

  it('reports that no expired sessions were removed', async () => {
    expect(await store.deleteExpiredSessions()).toBe(0);
  });

  it('reports that no old sessions were removed', async () => {
    expect(await store.deleteOldestSessions(1, 5)).toBe(0);
  });
});
