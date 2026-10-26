const { existsSync } = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { setTimeout: sleep } = require('node:timers/promises');

const ENDPOINT = 'https://apis.vinmonopolet.no/products/v0/details-normal';
const PAGE_SIZE = 1000;
const REQUEST_INTERVAL_MS = 1100; // Stay below the documented 60 requests/minute.
const MAX_REQUESTS = 3900; // Leave room below the 4000/day quota; shared across runs.

const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS products (
    product_id TEXT PRIMARY KEY,
    product_name TEXT NOT NULL,
    raw_data JSONB NOT NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`;

const UPSERT = `
  INSERT INTO products (product_id, product_name, raw_data)
  SELECT product_id, product_name, raw_data
  FROM jsonb_to_recordset($1::jsonb)
    AS incoming(product_id TEXT, product_name TEXT, raw_data JSONB)
  ON CONFLICT (product_id) DO UPDATE SET
    product_name = EXCLUDED.product_name,
    raw_data = EXCLUDED.raw_data,
    imported_at = now()
`;

function toRow(product) {
  const id = product?.basic?.productId;
  const name = product?.basic?.productShortName;
  if (!/^\d+$/.test(String(id ?? '')) || typeof name !== 'string') {  // There are some products in the API that have an empty name, so we change to allow it.
    throw new Error('API product is missing a valid basic.productId or basic.productShortName.');
  }
  return { product_id: String(id), product_name: name, raw_data: product };
}

function validateDate(value) {
  if (value === undefined) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)
      || Number.isNaN(Date.parse(value))
      || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new Error('--changed-since must be a valid date in YYYY-MM-DD format.');
  }
}

// Fetches sequentially, including retries, so every request obeys the rate limit.
function createApiClient(apiKey, { fetchImpl = fetch, wait = sleep, now = Date.now } = {}) {
  let requests = 0;
  let lastRequest;
  return async function fetchPage(start, changedSince) {
    const url = new URL(ENDPOINT);
    url.searchParams.set('maxResults', PAGE_SIZE);
    url.searchParams.set('start', start);
    if (changedSince) url.searchParams.set('changedSince', changedSince);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (requests >= MAX_REQUESTS) {
        throw new Error('Request limit reached. Rerun later; existing products are safe to import again.');
      }
      if (lastRequest !== undefined) {
        await wait(Math.max(0, REQUEST_INTERVAL_MS - (now() - lastRequest)));
      }
      lastRequest = now();
      requests += 1;

      let response;
      try {
        response = await fetchImpl(url, {
          headers: { 'Ocp-Apim-Subscription-Key': apiKey, Accept: 'application/json' },
          signal: AbortSignal.timeout(30000),
          redirect: 'error',
        });
      } catch {
        if (attempt === 3) throw new Error('API request failed after 4 attempts. Check network access.');
        await wait(1000 * 2 ** attempt);
        continue;
      }

      if (response.ok) {
        const products = await response.json();
        if (!Array.isArray(products)) throw new Error('Expected an array of products from the API.');
        return products;
      }

      // Do not log response bodies or headers: they can contain credentials.
      await response.body?.cancel();
      if (response.status === 401 || response.status === 403) {
        throw new Error(`API access denied (${response.status}). Check your key and products API subscription.`);
      }
      if (attempt === 3 || (response.status !== 429 && response.status < 500)) {
        throw new Error(`API request failed (HTTP ${response.status}).`);
      }
      const retryAfter = response.headers.get('retry-after');
      let delay = 1000 * 2 ** attempt;
      if (retryAfter) {
        const retryMs = /^\d+$/.test(retryAfter)
          ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - now();
        if (Number.isFinite(retryMs)) delay = Math.max(delay, retryMs);
      }
      // A daily quota response should stop the job instead of waiting for hours.
      if (delay > 60000) throw new Error('API quota exhausted. Wait until the quota resets before rerunning.');
      await wait(delay);
    }
  };
}

async function importProducts({ fetchPage, db, changedSince, dryRun = false, log = console.log, pageSize = PAGE_SIZE }) {
  validateDate(changedSince);
  let total = 0;
  let initialized = false;
  while (true) {
    const products = await fetchPage(total, changedSince);
    if (products.length === 0) break;
    const rows = products.map(toRow);
    // Validate the first response before creating a table.
    if (!dryRun) {
      if (!initialized) {
        await db.query(CREATE_TABLE);
        initialized = true;
      }
      // Each page is one atomic statement. Reruns safely retry any previous pages.
      await db.query(UPSERT, [JSON.stringify(rows)]);
    }
    total += products.length;
    log(`${dryRun ? 'Validated' : 'Imported'} ${total} products.`);
    // A short page is the last one rquested. Asking for more gives HTTP 400.
    if (products.length < pageSize) break;
  }
  log(`${dryRun ? 'Dry run complete' : 'Import complete'}: ${total} products.`);
  return total;
}

async function main() {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      'changed-since': { type: 'string' },
    },
  });
  validateDate(values['changed-since']);
  // Existing shell variables take priority; scripts/.env takes priority over backend/.env.
  for (const file of [path.join(__dirname, '.env'), path.join(__dirname, '../backend/.env')]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  const apiKey = process.env.VINMONOPOLET_API_KEY?.trim();
  if (!apiKey) throw new Error('Set VINMONOPOLET_API_KEY in scripts/.env before importing.');

  // Reuse the backend's pg dependency and database configuration.
  const db = values['dry-run'] ? undefined : require('../backend/db');
  try {
    if (db) await db.query('SELECT 1');
    await importProducts({
      fetchPage: createApiClient(apiKey),
      db,
      changedSince: values['changed-since'],
      dryRun: values['dry-run'],
    });
  } finally {
    if (db) await db.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Import failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { createApiClient, importProducts, toRow, validateDate };
