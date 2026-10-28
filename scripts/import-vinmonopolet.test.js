const test = require('node:test');
const assert = require('node:assert/strict');
const { createApiClient, importProducts, validateDate } = require('./import-vinmonopolet');

const product = (id, name = 'Example wine') => ({
  basic: { productId: id, productShortName: name },
  lastChanged: { date: '2026-10-15', time: '05:45:00' },
  extraField: { retained: true },
});

test('imports short pages until empty, preserving full payloads and upserting IDs', async () => {
  const starts = [];
  const queries = [];
  const pages = [[product('123')], [product('456')], []];
  const total = await importProducts({
    fetchPage: async (start, date) => {
      starts.push(start);
      assert.equal(date, '2026-10-15');
      return pages.shift();
    },
    db: { query: async (...args) => queries.push(args) },
    changedSince: '2026-10-15',
    pageSize: 1,
    log: () => {},
  });
  assert.equal(total, 2);
  assert.deepEqual(starts, [0, 1, 2]);
  assert.equal(queries.length, 3);
  assert.match(queries[1][0], /ON CONFLICT \(product_id\) DO UPDATE/);
  assert.deepEqual(JSON.parse(queries[1][1][0]), [{
    product_id: '123', product_name: 'Example wine', raw_data: product('123'),
  }]);
});

test('dry run validates products without touching the database', async () => {
  const pages = [[product('123')], []];
  assert.equal(await importProducts({
    fetchPage: async () => pages.shift(), dryRun: true, log: () => {},
  }), 1);
});

test('malformed API data fails before creating or writing tables', async () => {
  await assert.rejects(importProducts({
    fetchPage: async () => [{ basic: { productId: '123' } }],
    db: { query: () => assert.fail('must not write invalid data') },
    log: () => {},
  }), /productShortName/);
});

test('products with an empty name are imported', async () => {  // Products with an empty name can be returned by the API, and should still be imported.
  const queries = [];
  const pages = [[product('147901', '')], []];
  const total = await importProducts({
    fetchPage: async () => pages.shift(),
    db: { query: async (...args) => queries.push(args) },
    log: () => {},
  });
  assert.equal(total, 1);
  assert.deepEqual(JSON.parse(queries[1][1][0]), [{
    product_id: '147901', product_name: '', raw_data: product('147901', ''),
  }]);
});

// After a short page, the import stops without asking for another.
test('stops after a short page without asking for another', async () => {
  const starts = [];
  const total = await importProducts({
    fetchPage: async (start) => {
      starts.push(start);
      return [product('123'), product('456'), product('789')].slice(start, start + 2);
    },
    dryRun: true,
    pageSize: 2,
    log: () => {},
  });
  assert.equal(total, 3);
  assert.deepEqual(starts, [0, 2]);
});

test('database errors stop pagination so a failed page is not skipped', async () => {
  let fetched = 0;
  await assert.rejects(importProducts({
    fetchPage: async () => { fetched += 1; return [product('123')]; },
    db: { query: async (sql) => {
      if (sql.includes('INSERT')) throw new Error('database unavailable');
    } },
    log: () => {},
  }), /database unavailable/);
  assert.equal(fetched, 1);
});

test('client paginates with the authentication header and respects Retry-After', async () => {
  const calls = [];
  const waits = [];
  let time = 0;
  const responses = [
    new Response('', { status: 429, headers: { 'Retry-After': '2' } }),
    Response.json([product('123')]),
    Response.json([]),
  ];
  const fetchPage = createApiClient('test-key', {
    now: () => time,
    wait: async (ms) => { waits.push(ms); time += ms; },
    fetchImpl: async (url, options) => {
      calls.push({ url: new URL(url), options, time });
      return responses.shift();
    },
  });
  assert.equal((await fetchPage(1000, '2026-10-15')).length, 1);
  await fetchPage(1001);
  assert.equal(calls[0].url.searchParams.get('start'), '1000');
  assert.equal(calls[0].url.searchParams.get('maxResults'), '1000');
  assert.equal(calls[0].url.searchParams.get('changedSince'), '2026-10-15');
  assert.equal(calls[0].options.headers['Ocp-Apim-Subscription-Key'], 'test-key');
  assert.equal(calls[0].options.redirect, 'error');
  assert.ok(waits.includes(2000));
  assert.ok(calls[1].time - calls[0].time >= 2000);
  assert.ok(calls[2].time - calls[1].time >= 1100);
});

test('client rejects access failures and unexpected response shapes', async () => {
  const denied = createApiClient('test-key', {
    fetchImpl: async () => new Response('', { status: 403 }),
  });
  await assert.rejects(denied(0), /access denied \(403\)/);
  const malformed = createApiClient('test-key', {
    fetchImpl: async () => Response.json({ products: [] }),
  });
  await assert.rejects(malformed(0), /Expected an array/);
});

test('client stops on daily quota waits and bounds transient retries', async () => {
  const quota = createApiClient('test-key', {
    fetchImpl: async () => new Response('', { status: 429, headers: { 'Retry-After': '3600' } }),
  });
  await assert.rejects(quota(0), /quota exhausted/);
  let calls = 0;
  const failing = createApiClient('test-key', {
    fetchImpl: async () => { calls += 1; throw new Error('offline'); },
    wait: async () => {},
  });
  await assert.rejects(failing(0), /failed after 4 attempts/);
  assert.equal(calls, 4);
});

test('invalid change dates fail before any API request', () => {
  for (const date of ['yesterday', '2026-02-30', '2026-13-01', '2026-1-01']) {
    assert.throws(() => validateDate(date), /valid date/);
  }
  assert.doesNotThrow(() => validateDate('2024-02-29'));
});
