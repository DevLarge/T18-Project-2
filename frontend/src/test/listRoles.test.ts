import { describe, expect, it } from 'vitest';

/*
 * Safari and VoiceOver stop treating a list without bullets (list-style: none) as a list,
 * unless it has role="list" or is inside <nav>. Every list in the app is styled without
 * bullets, so every <ul> and <ol> needs the role. Found with VoiceOver, see docs/screen-reader.md.
 */
const sources = import.meta.glob(['../**/*.tsx', '!../**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** The main menu is inside <nav>, where Safari keeps the list role. */
const INSIDE_NAV = ['../components/layout/Header.tsx'];

describe('lister', () => {
  it('har role="list", så VoiceOver i Safari leser dem som lister', () => {
    const missing = Object.entries(sources)
      .filter(([file]) => !INSIDE_NAV.includes(file))
      .flatMap(([file, source]) =>
        [...source.matchAll(/<(ul|ol)\b[^>]*>/g)]
          // Downshift's getMenuProps gives role="listbox", the right role for suggestions.
          .filter(([tag]) => !tag.includes('role="list"') && !tag.includes('getMenuProps('))
          .map(([tag]) => `${file}: ${tag}`),
      );
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });
});
