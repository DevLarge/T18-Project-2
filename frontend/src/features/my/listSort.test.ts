import { describe, expect, it } from 'vitest';
import { LIST_SORTS, paramsForSort, sortFromParams } from './listSort';

const fromUrl = (search: string) => sortFromParams(new URLSearchParams(search));

describe('the order of a list page in the URL', () => {
  it('is the newest first without a value, so the plain address stays the same', () => {
    expect(fromUrl('')).toBe('NEWEST');
    expect(paramsForSort('NEWEST')).toEqual({});
  });

  it.each(LIST_SORTS.map((option) => option.sort))('round-trips %s', (sort) => {
    expect(fromUrl(new URLSearchParams(paramsForSort(sort)).toString())).toBe(sort);
  });

  it('reads the Norwegian values', () => {
    expect(fromUrl('sortering=din-dom')).toBe('OWN_RATING');
    expect(fromUrl('sortering=best-vurdert')).toBe('COMMUNITY_RATING');
    expect(fromUrl('sortering=navn')).toBe('NAME');
  });

  it('falls back to the newest first for a value it does not know', () => {
    expect(fromUrl('sortering=tull')).toBe('NEWEST');
    expect(fromUrl('sortering=NAME')).toBe('NEWEST');
    expect(fromUrl('sortering=')).toBe('NEWEST');
  });

  it('only uses values the back link on the wine page accepts', () => {
    // WineView trusts /mine/... addresses with lowercase letters, digits, = & and - only.
    for (const { param } of LIST_SORTS) {
      if (param !== null) expect(param).toMatch(/^[a-z0-9-]+$/);
    }
  });
});
