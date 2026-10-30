import { existsSync } from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

// Load backend/.env if it exists. Variables already set in the shell take priority.
const envFile = path.join(__dirname, '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required. See docs/setup.md.');
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });