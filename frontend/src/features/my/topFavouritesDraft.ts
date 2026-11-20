import type { WineSummary } from '../../lib/types';

/** The same limit as the API's MAX_TOP_FAVOURITES. */
export const MAX_TOP_FAVOURITES = 4;

/**
 * Small, pure steps for the top 4 the user is editing, so the rules are tested apart from the
 * buttons. Each returns a new list, or the same list when the step is not possible.
 */
export function moveWine(draft: WineSummary[], index: number, by: -1 | 1): WineSummary[] {
  const target = index + by;
  if (index < 0 || index >= draft.length || target < 0 || target >= draft.length) return draft;
  const next = [...draft];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function addWine(draft: WineSummary[], wine: WineSummary): WineSummary[] {
  if (draft.length >= MAX_TOP_FAVOURITES || draft.some((chosen) => chosen.id === wine.id)) {
    return draft;
  }
  return [...draft, wine];
}

export function removeWine(draft: WineSummary[], index: number): WineSummary[] {
  return draft.filter((_, position) => position !== index);
}
