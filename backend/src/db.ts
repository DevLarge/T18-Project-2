import { existsSync } from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';

// Load backend/.env if it exists. Variables already set in the shell take priority.
const envFile = path.join(__dirname, '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required. See docs/setup.md.');
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/**
 * Runs `work` in one transaction on one connection: either everything in it is saved, or
 * nothing is. Use the `client` it gets, not `pool`, for every query that belongs to it.
 */
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await work(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}