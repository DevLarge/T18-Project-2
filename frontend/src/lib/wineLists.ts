/** The lists a user can put a wine on. The same values as the enum WineList in the API. */
export const WINE_LISTS = ['FAVOURITE', 'WANT_TO_TRY', 'TRIED'] as const;
export type WineListName = (typeof WINE_LISTS)[number];

/**
 * The lists a wine is on after putting it on `list` (inList: true) or taking it off. The same
 * rules as the API, so the buttons can change at once, before the answer comes:
 * «Har prøvd» takes the wine off «Vil prøve», and the order is fixed, as in the API.
 * The API's version is in backend/src/lists/wine-lists.ts: change both together.
 */
export function listsAfterChange(
  current: readonly WineListName[],
  list: WineListName,
  inList: boolean,
): WineListName[] {
  const next = new Set(current);
  if (inList) next.add(list);
  else next.delete(list);
  if (inList && list === 'TRIED') next.delete('WANT_TO_TRY');
  return WINE_LISTS.filter((name) => next.has(name));
}
