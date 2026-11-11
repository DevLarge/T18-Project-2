// Restyles Istanbul's HTML coverage report (coverage/) after Vitest has written it.
//
// Istanbul only has three colour levels. We want four, so this script replaces its
// low/medium/high classes with our own:
//   100 %       → full    (green)
//   80–99.99 %  → partial (yellow)
//   0.01–79.99 % → low    (orange)
//   0 %         → none    (red)
// It also links kk-report.css, a cleaner stylesheet with dark mode.
//
// Run directly with `node scripts/coverage-report.mjs`, or through scripts/coverage.mjs.
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ISTANBUL_LEVELS = /\b(low|medium|high)\b/g;

export function coverageLevel(percent) {
  if (percent >= 100) return 'full';
  if (percent >= 80) return 'partial';
  if (percent > 0) return 'low';
  return 'none';
}

/** Replaces Istanbul's level class in a tag's class attribute with ours. */
function withLevel(tag, level) {
  return tag.replace(/class=(["'])([^"']*)\1/, (_match, quote, classes) => {
    const kept = classes.replace(ISTANBUL_LEVELS, '').replace(/\s+/g, ' ').trim();
    return `class=${quote}${kept} kk-${level}${quote}`;
  });
}

/**
 * One summary row: file name, bar, then a percentage and a count per metric.
 * The file name and the bar follow statements; each count follows its percentage.
 */
function restyleRow(row) {
  const cells = (row.match(/<td[^>]*>/g) ?? []).map((tag) => ({
    kind: /class="(\w+)/.exec(tag)?.[1],
    value: Number(/data-value="([^"]*)"/.exec(tag)?.[1]),
  }));
  const statements = cells.find((cell) => cell.kind === 'pct');
  if (!statements) return row;

  const rowLevel = coverageLevel(statements.value);
  let current = rowLevel;
  const levels = cells.map((cell) => {
    if (cell.kind === 'pct') current = coverageLevel(cell.value);
    return cell.kind === 'file' || cell.kind === 'pic' ? rowLevel : current;
  });

  let index = 0;
  return row.replace(/<td[^>]*>/g, (tag) => withLevel(tag, levels[index++]));
}

export function restyleHtml(html, prefix) {
  if (html.includes('kk-report.css')) return html; // already done

  let statementsLevel;
  let result = html
    // The four metric boxes at the top of each page.
    .replace(
      /<div class='fl pad1y space-right2'>(\s*<span class="strong">([\d.]+)% <\/span>)/g,
      (_match, inner, percent) => {
        const level = coverageLevel(Number(percent));
        statementsLevel ??= level;
        return `<div class='fl pad1y space-right2 kk-metric kk-${level}'>${inner}`;
      },
    )
    .replace(/<tr>[\s\S]*?<\/tr>/g, restyleRow)
    .replace(
      /<link rel="stylesheet" href="([./]*)base\.css" \/>/,
      (link) => `${link}\n    <link rel="stylesheet" href="${prefix}kk-report.css" />`,
    )
    .replace(
      '<meta charset="utf-8" />',
      '<meta charset="utf-8" />\n    <meta name="color-scheme" content="light dark" />',
    );

  if (statementsLevel) {
    result = result.replace(/class='status-line \w+'/, `class='status-line kk-${statementsLevel}'`);
  }
  return result;
}

export function restyleReport(reportDir) {
  copyFileSync(path.join(here, 'kk-report.css'), path.join(reportDir, 'kk-report.css'));

  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) {
        const depth = path.relative(reportDir, dir).split(path.sep).filter(Boolean).length;
        const html = readFileSync(full, 'utf8');
        writeFileSync(full, restyleHtml(html, '../'.repeat(depth)));
      }
    }
  };
  walk(reportDir);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  restyleReport(path.resolve(here, '..', 'coverage'));
}
