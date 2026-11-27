import { describe, expect, it } from 'vitest';
import {
  formatAuthor,
  formatAbv,
  formatCompact,
  formatCount,
  formatCountry,
  formatMonthYear,
  formatRating,
  formatRatingSummary,
  formatRelativeTime,
  pluralize,
} from './format';

// Intl uses a non-breaking space (U+00A0) as the thousands separator in nb-NO.
const nbsp = (s: string) => s.replace(/ /g, ' ');

describe('formatRating', () => {
  it('runder til én desimal med komma', () => {
    expect(formatRating(4.56)).toBe('4,6');
    expect(formatRating(4)).toBe('4,0');
  });
});

describe('formatCount', () => {
  it('bruker norsk tusenskille', () => {
    expect(formatCount(12345)).toBe(nbsp('12 345'));
  });
});

describe('pluralize', () => {
  it('velger entall for 1 og flertall ellers', () => {
    expect(pluralize(1, 'dom', 'dommer')).toBe('1 dom');
    expect(pluralize(0, 'dom', 'dommer')).toBe('0 dommer');
    expect(pluralize(23, 'dom', 'dommer')).toBe('23 dommer');
  });
});

describe('formatRatingSummary', () => {
  it('viser snitt og antall som tekst', () => {
    expect(
      formatRatingSummary({ average: 4.56, count: 23 }, { singular: 'dom', plural: 'dommer' }),
    ).toBe('4,6 av 5 · 23 dommer');
  });

  it('har en tydelig tekst når ingen har vurdert', () => {
    expect(
      formatRatingSummary({ average: null, count: 0 }, { singular: 'dom', plural: 'dommer' }),
    ).toBe('Ingen dommer ennå');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-10-30T12:00:00Z');

  it('viser «akkurat nå» for under ett minutt', () => {
    expect(formatRelativeTime('2026-10-30T11:59:30Z', now)).toBe('akkurat nå');
  });

  it('viser minutter og timer', () => {
    expect(formatRelativeTime('2026-10-30T11:45:00Z', now)).toBe('for 15 minutter siden');
    expect(formatRelativeTime('2026-10-30T09:00:00Z', now)).toBe('for 3 timer siden');
  });

  it('bruker «i går» for én dag siden', () => {
    expect(formatRelativeTime('2026-10-29T12:00:00Z', now)).toBe('i går');
  });
});

describe('formatAbv', () => {
  it('shows whole numbers without decimals and uses a Norwegian comma', () => {
    expect(formatAbv(13)).toBe('13 %');
    expect(formatAbv(12.5)).toBe('12,5 %');
  });
});

describe('formatCountry', () => {
  it('gives the Norwegian name for a country code', () => {
    expect(formatCountry('IT', 'Italy')).toBe('Italia');
    expect(formatCountry('de ', 'Germany')).toBe('Tyskland');
  });

  it('uses the fallback for a code that does not exist', () => {
    expect(formatCountry('!!', 'Atlantis')).toBe('Atlantis');
  });
});

describe('formatAuthor', () => {
  it('shows the username, and «Anonym student» for old reviews without one', () => {
    expect(formatAuthor('kari')).toBe('kari');
    expect(formatAuthor(null)).toBe('Anonym student');
  });
});

describe('formatMonthYear', () => {
  it('gives the month and year in Norwegian', () => {
    expect(formatMonthYear('2026-11-19T12:00:00.000Z')).toBe('november 2026');
  });

  it('uses Norwegian time, so the last hour of a month in UTC is the next month', () => {
    expect(formatMonthYear('2026-10-31T23:30:00.000Z')).toBe('november 2026');
  });
});

describe('formatCompact', () => {
  it('shortens a large number in Norwegian', () => {
    expect(formatCompact(21_013_536)).toBe('21\u00a0mill.');
  });
});
