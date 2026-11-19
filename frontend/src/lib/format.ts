import type { RatingSummary } from './types';

const LOCALE = 'nb-NO';

const ratingFormatter = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const countFormatter = new Intl.NumberFormat(LOCALE);
const compactFormatter = new Intl.NumberFormat(LOCALE, {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const abvFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const regionNames = new Intl.DisplayNames([LOCALE], { type: 'region', fallback: 'none' });

/** 4.56 → «4,6» */
export function formatRating(value: number): string {
  return ratingFormatter.format(value);
}

/** 12345 → «12 345» (med hardt mellomrom) */
export function formatCount(value: number): string {
  return countFormatter.format(value);
}

/** 21 013 536 → «21 mill.» – for store tall i overskrifter. */
export function formatCompact(value: number): string {
  return compactFormatter.format(value);
}

/** 13 → «13 %», 12.5 → «12,5 %» (med hardt mellomrom, som i norsk typografi). */
export function formatAbv(value: number): string {
  return `${abvFormatter.format(value)}\u00a0%`;
}

/** Landnavn på norsk fra landkoden. Ukjente koder gir `fallback`. */
export function formatCountry(code: string, fallback: string): string {
  try {
    return regionNames.of(code.trim().toUpperCase()) ?? fallback;
  } catch {
    return fallback; // Intl kaster for koder som ikke har riktig form.
  }
}

/** Velger riktig entall/flertall: (1, 'dom', 'dommer') → «1 dom». */
export function pluralize(count: number, singular: string, plural: string): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

/**
 * Vurdering som ren tekst – vises og leses alltid som tekst, aldri bare grafikk.
 * { average: 4.56, count: 23 } → «4,6 av 5 · 23 dommer»
 */
export function formatRatingSummary(
  summary: RatingSummary,
  { singular = 'vurdering', plural = 'vurderinger', scale = 5 } = {},
): string {
  if (summary.average === null || summary.count === 0) {
    return `Ingen ${plural} ennå`;
  }
  return `${formatRating(summary.average)} av ${scale} · ${pluralize(summary.count, singular, plural)}`;
}

const monthYearFormatter = new Intl.DateTimeFormat(LOCALE, {
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Oslo',
});

/** «2026-11-19T12:00:00Z» → «november 2026». In Norwegian time, so the month is the user's. */
export function formatMonthYear(iso: string): string {
  return monthYearFormatter.format(new Date(iso));
}

const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
];

/** «for 3 timer siden», «i går». `now` kan settes i tester. */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return relativeFormatter.format(Math.round(seconds / size), unit);
    }
  }
  return 'akkurat nå';
}

/** Shown for reviews written before login, which have no username. */
export const ANONYMOUS_AUTHOR = 'Anonym student';

/** The username of the author, or «Anonym student» for old reviews without one. */
export function formatAuthor(author: string | null): string {
  return author ?? ANONYMOUS_AUTHOR;
}
