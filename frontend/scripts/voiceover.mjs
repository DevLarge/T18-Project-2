// `npm run voiceover`: runs the screen reader script in docs/screen-reader.md with the real
// VoiceOver, and writes what it said to docs/voiceover-report.md.
//
// Playwright opens the app in WebKit, the engine in Safari, and moves focus and presses keys
// like a keyboard user. VoiceOver follows the focus and reads live regions, and Guidepup
// records every phrase it says. Each step has the phrases we expect, so the report says which
// steps passed. Only on macOS, and only after the one-time setup in docs/screen-reader.md.
//
// Needs the dev server (port 5173) and the backend running. BASE=<url> tests another address.
// `npm run voiceover -- 5,9` runs only steps 5 and 9.
import { voiceOver } from '@guidepup/guidepup';
import { webkit } from '@playwright/test';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFileSync } from 'node:fs';
import { release } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:5173/project2/';
const REPORT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../docs/voiceover-report.md',
);
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const run = promisify(execFile);

/**
 * The last thing VoiceOver said, asked from VoiceOver itself. Guidepup's lastSpokenPhrase()
 * only knows what its own commands caused, not what VoiceOver says when focus moves or a
 * live region changes.
 */
async function lastPhrase() {
  try {
    const { stdout } = await run('/usr/bin/osascript', [
      '-e',
      'tell application "VoiceOver" to return content of last phrase',
    ]);
    return stdout.trim();
  } catch {
    return '';
  }
}

/*
 * One AppleScript that runs for the whole test and asks VoiceOver for its last phrase about
 * 30 times a second. Starting osascript for each question took so long that a phrase was
 * lost when the next one came right after it, such as a heading and then a live region.
 * `log` writes each new phrase to stderr at once. The script stops when VoiceOver stops, so
 * it can never start VoiceOver again by asking.
 */
const END_OF_PHRASE = '␞';
const LISTENER = `
set previous to ""
repeat
  if application "VoiceOver" is not running then exit repeat
  try
    tell application "VoiceOver" to set phrase to content of last phrase
    if phrase is not previous then
      set previous to phrase
      log (phrase & "${END_OF_PHRASE}")
    end if
  end try
  delay 0.03
end repeat`;

/** Every phrase VoiceOver has said since listen(), in order. */
const spoken = [];
let listener = null;

function listen() {
  const child = spawn('/usr/bin/osascript', ['-e', LISTENER], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let rest = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk) => {
    const phrases = (rest + chunk).split(`${END_OF_PHRASE}\n`);
    rest = phrases.pop();
    for (const phrase of phrases) if (phrase.trim()) spoken.push(phrase.trim());
  });
  child.on('exit', () => {
    if (listener === child) listener = null;
  });
  listener = child;
}

function stopListening() {
  listener?.kill();
  listener = null;
}
process.on('exit', stopListening);

/** VoiceOver needs a moment to say what the last key press caused. */
const TAIL = 2500;

/**
 * Collects every new phrase VoiceOver says while `action` runs, for at least `ms` after it
 * starts and `TAIL` after it ends.
 */
async function record(action, ms) {
  if (!listener) return recordByAsking(action, ms);
  const from = spoken.length;
  const end = Date.now() + ms;
  await action();
  await wait(Math.max(end - Date.now(), TAIL));
  return spoken.slice(from);
}

/** The slower way, used only if the listener could not start: one osascript per question. */
async function recordByAsking(action, ms) {
  const phrases = [];
  let last = await lastPhrase();
  let done = false;
  const listening = (async () => {
    const end = Date.now() + ms;
    while (!done || Date.now() < end) {
      const phrase = await lastPhrase();
      if (phrase && phrase !== last) {
        phrases.push(phrase);
        last = phrase;
      }
      await wait(120);
    }
  })();
  await action();
  done = true;
  await listening;
  return phrases;
}

/** What VoiceOver reads item by item when the user moves on with VO + Right arrow. */
async function readOn(count) {
  const items = [];
  for (let i = 0; i < count; i++) {
    await voiceOver.next();
    items.push((await voiceOver.itemText()).trim());
  }
  return items;
}

const browser = await webkit.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await context.newPage();
const main = () => page.getByRole('main');

/**
 * Makes the WebKit window the active app in macOS, so VoiceOver reads it and not the terminal.
 * Playwright's bringToFront() only fronts the tab. AppKit is used instead of AppleScript, so
 * no Automation permission is needed.
 */
function activateBrowser() {
  const pid = execFileSync('pgrep', ['-n', '-f', 'Playwright.app/Contents/MacOS/Playwright'], {
    encoding: 'utf8',
  }).trim();
  execFileSync('/usr/bin/osascript', [
    '-l',
    'JavaScript',
    '-e',
    `ObjC.import('AppKit'); $.NSRunningApplication.runningApplicationWithProcessIdentifier(${pid})` +
      '.activateWithOptions($.NSApplicationActivateAllWindows | $.NSApplicationActivateIgnoringOtherApps)',
  ]);
}

async function go(urlPath) {
  await page.goto(BASE + urlPath);
  await page.waitForLoadState('networkidle');
  activateBrowser();
  await wait(2000);
}

/** Sends a GraphQL request with the page's cookies, so a login holds for the page too. */
async function api(query) {
  const response = await page.request.post(BASE + 'graphql', { data: { query } });
  const { errors } = await response.json();
  if (errors) throw new Error(errors[0].message);
}

/** Only logged-in users can review and keep lists. A new user each run has none of either. */
const logIn = () =>
  api(
    `mutation { register(input: { username: "vo_${Date.now().toString(36)}", password: "voiceover123" }) { id } }`,
  );
const logOut = () => api('mutation { logout }');

/** Focus first, then wait, so VoiceOver has read the control before the key press. */
async function press(locator, key) {
  await locator.focus();
  await wait(1500);
  await page.keyboard.press(key);
}

/** A count as the app writes it, with spaces between thousands: «13 504». */
const N = String.raw`\d[\d\s]*`;
/** «checked» in English or Norwegian, but not «unchecked» or «ikke avkrysset». */
const CHECKED = String.raw`(?<!ikke )(?:\bchecked|avkrysset|markert)\b`;

/*
 * The steps from docs/screen-reader.md. `expect` lists what VoiceOver must say at some point
 * during the step, as regular expressions. VoiceOver says roles in the language of macOS,
 * so the patterns accept English and Norwegian.
 */
const STEPS = [
  {
    title: 'Front page: landmarks and headings',
    expected:
      'From the top: the skip link, «Hovedmeny», the h1, then the sections with their headings.',
    expect: [/hovedmeny/i, /finn vinen medstudentene dine\s+faktisk\s+liker/i, /slik fungerer/i],
    ms: 500,
    // VO + Right arrow from the top, item by item. The commands that jump to the next
    // heading or landmark are key presses, which need Automation permission for System Events.
    async run(notes) {
      await go('');
      await page.getByRole('link', { name: 'Hopp til hovedinnhold' }).focus();
      await wait(1500);
      // The theme toggle and the category tiles come before «Slik fungerer» since #94 and #136.
      const items = await readOn(90);
      notes.push(`From the top: ${items.join(' → ')}`);
      return items;
    },
  },
  {
    title: 'Option + Tab once from the top',
    expected: '«Hopp til hovedinnhold, lenke».',
    expect: [/hopp til hovedinnhold/i],
    // Safari's Tab skips links unless «Press Tab to highlight each item» is on, and goes to
    // the first form control. Option + Tab is Safari's key for every item, links too.
    async run() {
      await go('');
      await page.keyboard.press('Alt+Tab');
    },
  },
  {
    title: 'Search «pinot» and press Enter',
    expected: 'The new page with its h1, «Utforsk viner», then «Viser … viner for «pinot»».',
    expect: [/utforsk viner/i, new RegExp(`viser ${N} av ${N} viner for .?pinot`, 'i')],
    ms: 6000,
    async run() {
      await go('');
      await page.getByRole('combobox', { name: 'Hva har du lyst til å smake?' }).focus();
      await page.keyboard.type('pinot');
      await page.keyboard.press('Enter');
    },
  },
  {
    title: 'The first wine card, item by item',
    expected:
      'The name as a heading and link, the winery, «Fellesskapet … av 5 · … vurderinger», then «Favoritt …» and «Vil prøve …» as toggle buttons.',
    expect: [/fellesskapet/i, /av 5/i, /favoritt/i, /vil prøve/i],
    ms: 500,
    async run(notes) {
      await page.getByRole('list', { name: 'Søkeresultater' }).getByRole('link').first().focus();
      await wait(1500);
      // Winery, the rating in three items, the end of its list, «Favoritt», then «Vil prøve».
      const items = await readOn(8);
      notes.push(`Items: ${items.join(' → ')}`);
      return items;
    },
  },
  {
    title: 'Tick «Rødvin» with Space',
    expected: '«checked, Rødvin, … viner» after Space, then the new number of hits.',
    // VoiceOver says «unchecked» when focus lands on the box, before Space. So the step asks
    // for «checked» with «Rødvin» in one phrase, which «unchecked» does not match.
    expect: [
      new RegExp(`${CHECKED}[^\\n]*rødvin|rødvin[^\\n]*${CHECKED}`, 'i'),
      new RegExp(`viser ${N} av ${N} vin`, 'i'),
    ],
    ms: 5000,
    async run() {
      await press(page.getByRole('checkbox', { name: /^Rødvin/ }), 'Space');
    },
  },
  {
    title: 'Remove the filter chip with Enter',
    expected: 'Focus on the next filter or on «Utforsk viner», then the new number of hits.',
    expect: [/utforsk viner|fjern filteret/i, new RegExp(`viser ${N} av ${N} vin`, 'i')],
    ms: 5000,
    async run() {
      await press(page.getByRole('link', { name: /^Fjern filteret/ }).first(), 'Enter');
    },
  },
  {
    title: 'Search «finnesikke»',
    expected: '«Ingen treff».',
    expect: [/ingen treff/i],
    ms: 6000,
    async run() {
      const box = page.getByRole('searchbox', { name: 'Søk etter vin' });
      await box.fill('');
      await box.focus();
      await page.keyboard.type('finnesikke');
    },
  },
  {
    title: 'Wine page: arrow keys in the stars',
    expected: '«0,5 av 5 stjerner, radio button, 1 of 10», then 1 and 1,5.',
    expect: [/0,5 av 5 stjerner/i, /1 av 5 stjerner/i, /1,5 av 5 stjerner/i],
    ms: 6000,
    async run() {
      await logIn();
      await go('vin/181199');
      await press(page.getByRole('radio', { name: '0,5 av 5 stjerner' }), 'ArrowRight');
      await wait(1500);
      await page.keyboard.press('ArrowRight');
    },
  },
  {
    title: 'Choose 4 stars, write a comment, «Lagre dommen»',
    expected: '«Dommen er lagret.» Focus on «Oppdater dommen».',
    expect: [/dommen er lagret/i, /oppdater dommen/i],
    ms: 6000,
    async run() {
      await page.getByRole('radio', { name: '4 av 5 stjerner' }).check();
      await page.getByRole('textbox', { name: /Kommentar/ }).fill('Fin og frisk');
      await press(main().getByRole('button', { name: 'Lagre dommen' }), 'Space');
    },
  },
  {
    title: '«Slett dommen»',
    expected: '«Dommen er slettet.» Focus on «Lagre dommen».',
    expect: [/dommen er slettet/i, /lagre dommen/i],
    ms: 6000,
    async run() {
      await press(main().getByRole('button', { name: 'Slett dommen' }), 'Space');
    },
  },
  {
    title: '«Vil prøve» on the wine page, then remove it on the «Vil prøve» list',
    expected: '«Fjernet fra listen. Listen er tom.» Focus on «Vil prøve, heading level 1».',
    expect: [/fjernet fra listen/i, /vil prøve/i],
    ms: 10000,
    async run() {
      await press(main().getByRole('button', { name: 'Vil prøve', exact: true }), 'Space');
      await wait(1500);
      await go('mine/vil-prove');
      await press(
        main()
          .getByRole('button', { name: /^Vil prøve/ })
          .first(),
        'Space',
      );
    },
  },
  {
    title: 'Log in with a wrong password',
    expected: '«Feil brukernavn eller passord.» Focus still on «Logg inn».',
    expect: [/feil brukernavn eller passord/i],
    ms: 6000,
    async run() {
      await logOut();
      await go('konto');
      await page.getByRole('textbox', { name: 'Brukernavn' }).fill('finnesikke');
      await page.getByLabel('Passord').fill('feilpassord1');
      // Exact, because «Logg inn som demobruker» is a button here too.
      await press(main().getByRole('button', { name: 'Logg inn', exact: true }), 'Space');
    },
  },
  {
    title: '«Lag bruker», then the two fields',
    expected: '«Lag bruker, heading level 1». The rules are read with the fields.',
    expect: [/lag bruker/i, /3.30 tegn/i, /minst 8 tegn/i],
    ms: 13000,
    async run() {
      await press(main().getByRole('button', { name: 'Lag bruker' }), 'Space');
      await wait(3000);
      await page.getByRole('textbox', { name: 'Brukernavn' }).focus();
      await wait(4000);
      await page.getByLabel('Passord').focus();
    },
  },
  {
    title: 'Phone size: the filter dialog',
    expected:
      'The dialog with its heading. After «Vis … viner», focus back on «Filtrer (1 valgt)».',
    expect: [/filtrer/i, /rødvin/i, /1 valgt/i],
    ms: 15000,
    async run() {
      await page.setViewportSize({ width: 390, height: 844 });
      await go('sok?q=pinot');
      await press(page.getByRole('button', { name: /^Filtrer/ }), 'Space');
      await wait(3000);
      await press(page.getByRole('dialog').getByRole('checkbox', { name: /^Rødvin/ }), 'Space');
      await wait(3000);
      await press(page.getByRole('dialog').getByRole('button', { name: /^Vis \d/ }), 'Space');
    },
  },
  {
    title: 'Offline, then search',
    expected: '«Du er frakoblet …», and an error that says what is wrong.',
    expect: [/frakoblet/i],
    ms: 11000,
    async run() {
      await page.setViewportSize({ width: 1280, height: 860 });
      await go('sok');
      await context.setOffline(true);
      await wait(3000);
      await page.getByRole('searchbox', { name: 'Søk etter vin' }).focus();
      await page.keyboard.type('riesling');
      await wait(4000);
      await context.setOffline(false);
    },
  },
];

const results = [];
try {
  await voiceOver.start();
  listen();
  activateBrowser();
  await wait(2000);
  // If the listener stopped, or heard nothing while VoiceOver did speak, use the slower way.
  if (listener && spoken.length === 0 && (await lastPhrase())) stopListening();
  if (!listener) console.log('The listener did not start. Asking VoiceOver for each phrase.');
  for (const [index, step] of STEPS.entries()) {
    const n = index + 1;
    if (only && !only.includes(n)) continue;
    const notes = [];
    let heard = [];
    activateBrowser();
    let error;
    try {
      let read = [];
      heard = await record(async () => {
        read = (await step.run(notes)) ?? [];
      }, step.ms ?? 4000);
      heard = [...heard, ...read.filter((item) => item && !heard.includes(item))];
    } catch (cause) {
      error = cause instanceof Error ? cause.message.split('\n')[0] : String(cause);
    }
    const text = heard.join('\n');
    const missing = step.expect.filter((pattern) => !pattern.test(text));
    const unwanted = (step.reject ?? []).filter((pattern) => pattern.test(text));
    const passed = !error && missing.length === 0 && unwanted.length === 0;
    results.push({ n, step, heard, notes, error, missing, unwanted, passed });
    console.log(`${passed ? '✓' : '✗'} ${n}. ${step.title}`);
    for (const phrase of heard) console.log(`    ${phrase}`);
  }
} finally {
  stopListening();
  await browser.close();
  await voiceOver.stop().catch(() => undefined);
}

const macOS = execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim();
const passedCount = results.filter((result) => result.passed).length;
const cell = (text) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');

const report = [
  '# VoiceOver report',
  '',
  'Generated by `npm run voiceover` in `frontend/`. Do not edit by hand: run it again.',
  'The steps and how to read them are in [screen reader testing](screen-reader.md).',
  '',
  `- **Date:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
  `- **Screen reader:** VoiceOver on macOS ${macOS} (Darwin ${release()})`,
  `- **Browser:** WebKit ${browser.version()} from Playwright, the engine in Safari`,
  `- **Address:** ${BASE}`,
  `- **Result:** ${passedCount} of ${results.length} steps passed${only ? ` (only steps ${only.join(', ')} were run)` : ''}`,
  '',
  '| # | Step | Expected | Result |',
  '| --- | --- | --- | --- |',
  ...results.map(
    ({ n, step, passed }) =>
      `| ${n} | ${cell(step.title)} | ${cell(step.expected)} | ${passed ? 'Passed' : '**Failed**'} |`,
  ),
  '',
  '## What VoiceOver said',
  '',
  ...results.flatMap(({ n, step, heard, notes, error, missing, unwanted, passed }) => [
    `### ${n}. ${step.title} – ${passed ? 'passed' : 'failed'}`,
    '',
    ...(error ? [`The step stopped: ${error}`, ''] : []),
    ...missing.map((pattern) => `- Not said: \`${pattern.source}\``),
    ...unwanted.map((pattern) => `- Said, but should not: \`${pattern.source}\``),
    ...(missing.length || unwanted.length ? [''] : []),
    ...notes.map((note) => `- ${note}`),
    ...(notes.length ? [''] : []),
    ...(heard.length ? heard.map((phrase) => `> ${cell(phrase)}  `) : ['> (nothing)']),
    '',
  ]),
].join('\n');

writeFileSync(REPORT, report);
console.log(`\n${passedCount} of ${results.length} steps passed. Report: ${REPORT}`);
process.exit(passedCount === results.length ? 0 : 1);
