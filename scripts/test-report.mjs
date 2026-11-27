// `npm run test:report`: runs the unit tests of the frontend and the backend with coverage,
// and writes the result to docs/test-report.md: how many tests ran, and the line, branch,
// function and statement coverage, in total, per folder, and for the files with the lowest
// branch coverage.
//
// Set TEST_DATABASE_URL first (see docs/api.md) to count the backend tests that need
// PostgreSQL. Without it they are skipped, and the report says so.
// Exits with 1 if a test fails or the coverage is under the limits in the Vitest configs.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPORT = path.join(root, 'docs', 'test-report.md');
const METRICS = ['lines', 'branches', 'functions', 'statements'];
const LOWEST = 10;

/** Runs Vitest with coverage in one package, and reads the two JSON files it writes. */
function run(name) {
  const cwd = path.join(root, name);
  const out = mkdtempSync(path.join(tmpdir(), `test-report-${name}-`));
  const results = path.join(out, 'results.json');
  const vitest = spawnSync(
    'npx',
    [
      'vitest',
      'run',
      '--coverage',
      '--coverage.reporter=json-summary',
      `--coverage.reportsDirectory=${out}`,
      '--reporter=default',
      '--reporter=json',
      `--outputFile.json=${results}`,
    ],
    { cwd, stdio: 'inherit', shell: process.platform === 'win32' },
  );
  const summary = path.join(out, 'coverage-summary.json');
  try {
    // Vitest writes no coverage when a test fails, so there is nothing true to report.
    if (!existsSync(results) || !existsSync(summary)) {
      console.error(
        `\n${name}: the tests did not finish, so no report is written. Fix them and run again.`,
      );
      process.exit(1);
    }
    const tests = JSON.parse(readFileSync(results, 'utf8'));
    const coverage = JSON.parse(readFileSync(summary, 'utf8'));
    const files = Object.entries(coverage)
      .filter(([file]) => file !== 'total')
      .map(([file, numbers]) => ({
        file: path.relative(cwd, file).split(path.sep).join('/'),
        ...numbers,
      }));
    return {
      name,
      status: vitest.status ?? 1,
      tests,
      total: coverage.total,
      files,
    };
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const percent = ({ covered, total }) =>
  total === 0 ? '–' : `${((covered / total) * 100).toFixed(1)} %`;
const cell = (numbers) => `${percent(numbers)} (${numbers.covered} of ${numbers.total})`;

/** Adds up the files of each folder: `src/features/search/…` counts under `src/features/search`. */
function byFolder(files) {
  const folders = new Map();
  for (const file of files) {
    const parts = file.file.split('/');
    const depth = parts[1] === 'features' ? 3 : 2;
    const folder = parts.length > depth ? parts.slice(0, depth).join('/') : parts[0];
    const sum = folders.get(folder) ?? Object.fromEntries(METRICS.map((m) => [m, [0, 0]]));
    for (const metric of METRICS) {
      sum[metric][0] += file[metric].covered;
      sum[metric][1] += file[metric].total;
    }
    folders.set(folder, sum);
  }
  return [...folders.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function section({ name, tests, total, files }, title, note) {
  const skipped = tests.numPendingTests + tests.numTodoTests;
  const lowest = files
    .filter((file) => file.branches.total > 0)
    .sort(
      (a, b) =>
        a.branches.covered / a.branches.total - b.branches.covered / b.branches.total ||
        b.branches.total - a.branches.total,
    )
    .slice(0, LOWEST);
  return [
    `## ${title}`,
    '',
    `- **Tests:** ${tests.numPassedTests} passed, ${tests.numFailedTests} failed and ${skipped} skipped, in ${tests.testResults.length} files`,
    ...(note ? [`- ${note}`] : []),
    `- **Files measured:** ${files.length} in \`${name}/src\``,
    '',
    '| Lines | Branches | Functions | Statements |',
    '| --- | --- | --- | --- |',
    `| ${METRICS.map((metric) => cell(total[metric])).join(' | ')} |`,
    '',
    '### Per folder',
    '',
    '| Folder | Lines | Branches | Functions | Statements |',
    '| --- | --- | --- | --- | --- |',
    ...byFolder(files).map(
      ([folder, sum]) =>
        `| \`${folder}\` | ${METRICS.map((metric) => percent({ covered: sum[metric][0], total: sum[metric][1] })).join(' | ')} |`,
    ),
    '',
    `### The ${lowest.length} files with the lowest branch coverage`,
    '',
    '| File | Branches | Lines |',
    '| --- | --- | --- |',
    ...lowest.map(
      (file) => `| \`${file.file}\` | ${cell(file.branches)} | ${percent(file.lines)} |`,
    ),
    '',
  ];
}

const frontend = run('frontend');
const backend = run('backend');
const withDatabase = Boolean(process.env.TEST_DATABASE_URL);

const lines = [
  '# Test report',
  '',
  'Generated by `npm run test:report` from the repository root. Do not edit by hand: run it again.',
  'What the tests cover, and how to run them, is in [Testing](testing.md).',
  '',
  `- **Date:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  `- **Node.js:** ${process.version}`,
  '- **Coverage:** measured by Vitest with V8, on the unit, component and API tests. The Playwright tests are not part of it.',
  '- **Not counted:** the tests themselves and their helpers, and the files that only start something (`src/main.tsx`, `src/server.ts` and `src/scripts/`).',
  '',
  ...section(frontend, 'Frontend'),
  ...section(
    backend,
    'Backend',
    withDatabase
      ? '**Database:** `TEST_DATABASE_URL` was set, so the tests that need PostgreSQL ran.'
      : '**Database:** `TEST_DATABASE_URL` was not set, so the tests that need PostgreSQL were skipped. The code that talks to the database is then not run, and the coverage is lower than it really is.',
  ),
];

writeFileSync(REPORT, lines.join('\n'));
console.log(`\nTest report: ${REPORT}`);
process.exit(frontend.status === 0 && backend.status === 0 ? 0 : 1);
