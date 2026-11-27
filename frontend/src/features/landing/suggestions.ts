import type { SearchState } from '../../lib/searchParams';

export interface Suggestion {
  label: string;
  search: SearchState;
}

/**
 * Shortcuts into the search, in sets of five. Each set has one food, one grape, one
 * country and type, one type and one other search, so every set covers different ways to
 * find a wine. All of them match thousands of wines in the full X-Wines data
 * (Portugisisk sterkvin has the fewest, about 800).
 */
export const SUGGESTION_SETS: Suggestion[][] = [
  [
    { label: 'Til pizza', search: { foods: ['Pizza'] } },
    { label: 'Riesling', search: { grapes: ['Riesling'] } },
    { label: 'Italiensk rødvin', search: { types: ['RED'], countries: ['IT'] } },
    { label: 'Bobler til feiring', search: { types: ['SPARKLING'] } },
    { label: 'Best likt av studenter', search: { sort: 'rating' } },
  ],
  [
    { label: 'Til skalldyr', search: { foods: ['Shellfish'] } },
    { label: 'Pinot Noir', search: { grapes: ['Pinot Noir'] } },
    { label: 'Spansk rødvin', search: { types: ['RED'], countries: ['ES'] } },
    { label: 'Rosé til sommeren', search: { types: ['ROSE'] } },
    { label: 'Lett i alkohol', search: { alcohol: 'low' } },
  ],
  [
    { label: 'Til biff', search: { foods: ['Beef'] } },
    { label: 'Chardonnay', search: { grapes: ['Chardonnay'] } },
    { label: 'Fransk hvitvin', search: { types: ['WHITE'], countries: ['FR'] } },
    { label: 'Søtt til dessert', search: { types: ['DESSERT'] } },
    { label: 'Mest vurdert', search: { sort: 'reviews' } },
  ],
  [
    { label: 'Til ostebrettet', search: { foods: ['Maturated Cheese'] } },
    { label: 'Malbec fra Argentina', search: { grapes: ['Malbec'], countries: ['AR'] } },
    { label: 'Portugisisk sterkvin', search: { types: ['FORTIFIED'], countries: ['PT'] } },
    { label: 'Til vilt', search: { foods: ['Game Meat'] } },
    { label: 'Over 4 stjerner', search: { minRating: 4 } },
  ],
  [
    { label: 'Til tacokvelden', search: { foods: ['Spicy Food'] } },
    { label: 'Sauvignon Blanc', search: { grapes: ['Sauvignon Blanc'] } },
    { label: 'Tysk hvitvin', search: { types: ['WHITE'], countries: ['DE'] } },
    { label: 'Til kylling', search: { foods: ['Poultry'] } },
    { label: 'Sangiovese', search: { grapes: ['Sangiovese'] } },
  ],
];

/** Which set this visit shows. Kept for the session, so the terms do not change mid-visit. */
const SESSION_KEY = 'suggestionSet';
/** Which set the next visit shows. */
const NEXT_KEY = 'suggestionSetNext';

function readIndex(storage: Storage, key: string): number | null {
  const value = Number.parseInt(storage.getItem(key) ?? '', 10);
  return Number.isInteger(value) && value >= 0 ? value % SUGGESTION_SETS.length : null;
}

/**
 * Picks the set for this visit: the same set for the whole session, and the next set on the
 * next visit. Falls back to the first set if the browser blocks storage.
 */
export function pickSuggestionSet(): Suggestion[] {
  try {
    let index = readIndex(window.sessionStorage, SESSION_KEY);
    if (index === null) {
      index = readIndex(window.localStorage, NEXT_KEY) ?? 0;
      window.sessionStorage.setItem(SESSION_KEY, String(index));
      window.localStorage.setItem(NEXT_KEY, String((index + 1) % SUGGESTION_SETS.length));
    }
    return SUGGESTION_SETS[index];
  } catch {
    return SUGGESTION_SETS[0];
  }
}
