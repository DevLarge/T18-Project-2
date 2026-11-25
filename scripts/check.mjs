#!/usr/bin/env node
// Pre-PR check: runs formatting, linting, type checking, tests with coverage and the
// build for frontend and backend, then prints a summary and a link to the coverage
// report. Run from the repository root:
//
//   npm run check            all checks
//   npm run check -- --fix   run Prettier and ESLint fixes first
//   npm run check -- --e2e   also run the Playwright tests. With TEST_DATABASE_URL set, the
//                            tests against the real backend run too (see docs/api.md)
//
// A step is skipped when its npm script does not exist in that package (for example
// lint in the backend before ESLint is set up). Every step runs even if an earlier one
// fails, so you see all problems at once. Exits with 1 if anything failed.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { styleText } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));

const STEPS = [
  { pkg: 'frontend', name: 'Prettier', script: 'format:check', fix: 'format' },
  { pkg: 'frontend', name: 'ESLint', script: 'lint', fix: 'lint -- --fix' },
  { pkg: 'frontend', name: 'TypeScript', script: 'typecheck' },
  { pkg: 'frontend', name: 'Tests + coverage', script: 'test:coverage' },
  { pkg: 'frontend', name: 'Build', script: 'build' },
  { pkg: 'frontend', name: 'E2E (Playwright)', script: 'e2e', only: '--e2e' },
  // Against the real backend and the test database. Skips itself without TEST_DATABASE_URL.
  { pkg: 'frontend', name: 'E2E with backend', script: 'e2e:api', only: '--e2e' },
  { pkg: 'backend', name: 'Prettier', script: 'format:check', fix: 'format' },
  { pkg: 'backend', name: 'ESLint', script: 'lint', fix: 'lint -- --fix' },
  { pkg: 'backend', name: 'TypeScript', script: 'typecheck' },
  { pkg: 'backend', name: 'Tests', script: 'test' },
];

const scriptsOf = (pkg) =>
  JSON.parse(readFileSync(path.join(root, pkg, 'package.json'), 'utf8')).scripts ?? {};

function run(pkg, script) {
  return new Promise((resolve) => {
    const started = performance.now();
    let output = '';
    const child = spawn(`npm run ${script}`, {
      cwd: path.join(root, pkg),
      shell: true,
      env: { ...process.env, FORCE_COLOR: '1' },
    });
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => {
      resolve({
        ok: code === 0,
        output,
        seconds: (performance.now() - started) / 1000,
      });
    });
  });
}

const label = (step) => `${step.pkg.padEnd(9)}${step.name}`;

if (args.has('--fix')) {
  for (const step of STEPS.filter((s) => s.fix && scriptsOf(s.pkg)[s.script])) {
    process.stdout.write(`fix  ${label(step)} … `);
    const result = await run(step.pkg, step.fix);
    console.log(result.ok ? 'done' : styleText('yellow', 'could not fix everything'));
  }
  console.log();
}

const results = [];
for (const step of STEPS) {
  if (step.only && !args.has(step.only)) continue;
  if (!scriptsOf(step.pkg)[step.script]) {
    console.log(styleText('gray', `  –  ${label(step)}  not set up`));
    results.push({ step, skipped: true });
    continue;
  }
  // In a terminal, show the running step and overwrite it with the result.
  if (process.stdout.isTTY) process.stdout.write(`  …  ${label(step)}`);
  const result = await run(step.pkg, step.script);
  const mark = result.ok ? styleText('green', '✓') : styleText('red', '✗');
  const time = styleText('gray', `${result.seconds.toFixed(1)} s`);
  if (process.stdout.isTTY) process.stdout.write('\r');
  console.log(`  ${mark}  ${label(step)}  ${time}`);
  results.push({ step, ...result });
}

const failed = results.filter((r) => r.ok === false);
for (const { step, output } of failed) {
  console.log(styleText(['red', 'bold'], `\n── ${label(step).replace(/\s+/, ' ')} failed ──`));
  console.log(output.trim());
}

// The coverage summary that Vitest prints at the end of the run, coloured like the
// HTML report: 100 % green, 80–99 % yellow, under 80 % orange, 0 % red.
// Basic terminal colours have no orange, so that one uses the 256-colour code 208.
const orange = (text) => (process.stdout.isTTY ? `\x1b[38;5;208m${text}\x1b[39m` : text);
const colourByLevel = (percent, text) => {
  if (percent >= 100) return styleText('green', text);
  if (percent >= 80) return styleText('yellow', text);
  if (percent > 0) return orange(text);
  return styleText('red', text);
};
const coverage = results.find((r) => r.step.script === 'test:coverage');
const plain = coverage?.output.replace(/\x1b\[[0-9;]*m/g, '') ?? '';
const summary = plain.match(/^(Statements|Branches|Functions|Lines)\s*:\s*([\d.]+)%.*$/gm);
if (summary) {
  console.log('\nCoverage (frontend)');
  for (const line of summary) {
    const percent = Number(/:\s*([\d.]+)%/.exec(line)[1]);
    console.log(`  ${colourByLevel(percent, line)}`);
  }
}

const report = path.join(root, 'frontend', 'coverage', 'index.html');
if (existsSync(report)) console.log(`\nCoverage report: ${pathToFileURL(report).href}`);

const ran = results.filter((r) => !r.skipped).length;
console.log(
  failed.length
    ? styleText(
        ['red', 'bold'],
        `\n${failed.length} of ${ran} checks failed. Fix them before opening a PR.`,
      )
    : styleText(['green', 'bold'], `\nAll ${ran} checks passed. Ready for a PR.`),
);
process.exit(failed.length ? 1 : 0);
