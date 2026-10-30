// Creates the tables and indexes in sql/schema.sql. Safe to run more than once.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pool } from '../db';

async function main() {
    const sql = readFileSync(path.join(__dirname, '..', '..', 'sql', 'schema.sql'), 'utf8');
    await pool.query(sql);
    console.log('Schema is up to date.');
}

main()
    .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
    })
    .finally(() => pool.end());