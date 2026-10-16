const { existsSync } = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

const envFile = path.join(__dirname, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required');
}

module.exports = new Pool({ connectionString: process.env.DATABASE_URL });
