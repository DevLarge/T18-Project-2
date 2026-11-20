import { describe, expect, it } from 'vitest';
import type { WineSummary } from '../../lib/types';
import { addWine, moveWine, removeWine } from './topFavouritesDraft';

const wine = (id: string) => ({ id, name: `Vin ${id}` }) as WineSummary;
const ids = (draft: WineSummary[]) => draft.map((chosen) => chosen.id);
const draft = ['1', '2', '3'].map(wine);

describe('moveWine', () => {
  it('moves a wine one place up or down', () => {
    expect(ids(moveWine(draft, 1, -1))).toEqual(['2', '1', '3']);
    expect(ids(moveWine(draft, 1, 1))).toEqual(['1', '3', '2']);
  });

  it('leaves the list as it is at the top and the bottom', () => {
    expect(moveWine(draft, 0, -1)).toBe(draft);
    expect(moveWine(draft, 2, 1)).toBe(draft);
  });
});

describe('addWine', () => {
  it('adds a wine at the end', () => {
    expect(ids(addWine(draft, wine('9')))).toEqual(['1', '2', '3', '9']);
  });

  it('adds no fifth wine, and no wine twice', () => {
    const full = addWine(draft, wine('4'));
    expect(addWine(full, wine('5'))).toBe(full);
    expect(addWine(draft, wine('2'))).toBe(draft);
  });
});

describe('removeWine', () => {
  it('takes a wine out, and the others move up', () => {
    expect(ids(removeWine(draft, 0))).toEqual(['2', '3']);
  });
});
