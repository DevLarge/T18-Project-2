import { formatCountry } from './format';
import type { WineListName } from './wineLists';
import type { WineSummary, WineType } from './types';

/** The wine fields the frontend reads from the GraphQL API. */
export interface ApiWine {
  id: string;
  name: string;
  type: string;
  grapes: string[];
  country: string | null;
  countryCode: string | null;
  wineryName: string | null;
  communityRating: number | null;
  communityRatingCount: number;
  /**
   * The logged-in user's lists with this wine on them. Not used here: it is asked for in the
   * same query as the wine, so the list buttons can read it from the cache (useWineList).
   */
  myLists: WineListName[];
}

/** The API uses the type names from X-Wines. "Dessert/Port" is our "Sterkvin". */
const WINE_TYPE_BY_API_NAME: Record<string, WineType> = {
  Red: 'RED',
  White: 'WHITE',
  Rosé: 'ROSE',
  Sparkling: 'SPARKLING',
  Dessert: 'DESSERT',
  'Dessert/Port': 'FORTIFIED',
};

export function toWineType(apiType: string): WineType | null {
  return WINE_TYPE_BY_API_NAME[apiType] ?? null;
}

export function toApiWineType(type: WineType): string {
  const entry = Object.entries(WINE_TYPE_BY_API_NAME).find(([, wineType]) => wineType === type);
  return entry ? entry[0] : type;
}

/**
 * Converts a wine from the API to the shape the components use.
 * Returns null for an unknown type, because the card cannot show a wine without one.
 */
export function toWineSummary(wine: ApiWine): WineSummary | null {
  const type = toWineType(wine.type);
  if (!type) return null;

  return {
    id: wine.id,
    name: wine.name,
    type,
    grapes: wine.grapes,
    country: wine.countryCode
      ? formatCountry(wine.countryCode, wine.country ?? 'Ukjent land')
      : (wine.country ?? 'Ukjent land'),
    winery: wine.wineryName ?? 'Ukjent produsent',
    community: { average: wine.communityRating, count: wine.communityRatingCount },
    students: null, // Cards show the shared average in `community`.
  };
}
