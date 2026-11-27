import { describe, expect, it } from 'vitest';
import { wineTypeFromSlug, WINE_TYPES } from './wineTypes';

describe('wineTypeFromSlug', () => {
  it('finds the type for a slug', () => {
    expect(wineTypeFromSlug(WINE_TYPES.RED.slug)).toBe('RED');
  });

  it.each([null, undefined, '', 'orange'])('gives null for %j', (slug) => {
    expect(wineTypeFromSlug(slug)).toBeNull();
  });
});
