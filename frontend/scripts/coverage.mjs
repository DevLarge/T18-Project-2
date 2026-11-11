// `npm run test:coverage`: runs Vitest with coverage, restyles the HTML report and
// prints a link to it. Exits with Vitest's exit code, so failing tests or coverage
// below the thresholds in vitest.config.ts still fail the command.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { restyleReport } from './coverage-report.mjs';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportDir = path.join(frontend, 'coverage');

const vitest = spawnSync('npx', ['vitest', 'run', '--coverage', ...process.argv.slice(2)], {
  cwd: frontend,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const index = path.join(reportDir, 'index.html');
if (existsSync(index)) {
  restyleReport(reportDir);
  console.log(`\nCoverage report: ${pathToFileURL(index).href}`);
}

process.exit(vitest.status ?? 1);
