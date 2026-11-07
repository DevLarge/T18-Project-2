import type { WineType } from './types';
import { WINE_TYPE_ORDER, WINE_TYPES, wineTypeFromSlug } from './wineTypes';

/**
 * The search state lives in the URL, which is the source of truth, so it survives
 * a reload, can be shared and works with the back button.
 *
 * Always read it with `parseSearchParams` and build links with `buildSearchUrl`.
 */
export const SEARCH_PATH = '/sok';

export type SortOption = 'rating' | 'reviews' | 'name' | 'alcohol';
export type AlcoholLevel = 'low' | 'medium' | 'high';

export interface SearchState {
  q?: string;
  types?: WineType[];
  /** Country codes, for example `IT`. */
  countries?: string[];
  grapes?: string[];
  /** Food pairings as the API names them, for example `Pizza`. Match `harmonize` in X-Wines. */
  foods?: string[];
  minRating?: number;
  alcohol?: AlcoholLevel;
  sort?: SortOption;
}

export const RATING_OPTIONS = [3, 3.5, 4, 4.5];

const SORT_OPTIONS: SortOption[] = ['rating', 'reviews', 'name', 'alcohol'];

const ALCOHOL_SLUGS: Record<AlcoholLevel, string> = {
  low: 'lav',
  medium: 'middels',
  high: 'hoy',
};

/** Selected values in a fixed order give stable URLs, whatever order the user clicked in. */
function sortedTypes(types: WineType[] = []): WineType[] {
  return WINE_TYPE_ORDER.filter((type) => types.includes(type));
}

export function toSearchParams(state: SearchState): URLSearchParams {
  const params = new URLSearchParams();
  const add = (key: string, values: (string | undefined)[]) => {
    for (const value of values) {
      if (value) params.append(key, value);
    }
  };

  add('q', [state.q?.trim().replace(/\s+/g, ' ')]);
  add(
    'type',
    sortedTypes(state.types).map((type) => WINE_TYPES[type].slug),
  );
  add('land', [...(state.countries ?? [])].sort());
  add('drue', [...(state.grapes ?? [])].sort());
  add('mat', [...(state.foods ?? [])].sort());
  add('vurdering', [state.minRating?.toString()]);
  add('alkohol', [state.alcohol && ALCOHOL_SLUGS[state.alcohol]]);
  add('sort', [state.sort]);
  return params;
}

/** Builds a link to the search page. An empty state gives `/sok`, which browses everything. */
export function buildSearchUrl(state: SearchState = {}): string {
  const query = toSearchParams(state).toString();
  return query ? `${SEARCH_PATH}?${query}` : SEARCH_PATH;
}

/** All distinct values of a parameter that are not empty. */
function readList(params: URLSearchParams, key: string): string[] {
  return [...new Set(params.getAll(key).map((value) => value.trim()))].filter(Boolean);
}

/** Values that do not make sense are ignored, since anyone can edit a URL. */
export function parseSearchParams(params: URLSearchParams): SearchState {
  const state: SearchState = {};

  const q = params.get('q')?.trim();
  if (q) state.q = q;

  const types = readList(params, 'type').flatMap((slug) => wineTypeFromSlug(slug) ?? []);
  if (types.length > 0) state.types = types;

  const countries = readList(params, 'land');
  if (countries.length > 0) state.countries = countries;

  const grapes = readList(params, 'drue');
  if (grapes.length > 0) state.grapes = grapes;

  const foods = readList(params, 'mat');
  if (foods.length > 0) state.foods = foods;

  const minRating = Number(params.get('vurdering'));
  if (RATING_OPTIONS.includes(minRating)) state.minRating = minRating;

  const alcoholSlug = params.get('alkohol');
  const alcohol = (Object.keys(ALCOHOL_SLUGS) as AlcoholLevel[]).find(
    (level) => ALCOHOL_SLUGS[level] === alcoholSlug,
  );
  if (alcohol) state.alcohol = alcohol;

  const sort = params.get('sort') as SortOption | null;
  if (sort && SORT_OPTIONS.includes(sort)) state.sort = sort;

  return state;
}

export function toggleValue<T>(values: T[] = [], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

/** The number of selected filters. The search text and the sorting are not filters. */
export function activeFilterCount({
  types = [],
  countries = [],
  grapes = [],
  foods = [],
  minRating,
  alcohol,
}: SearchState): number {
  return (
    types.length +
    countries.length +
    grapes.length +
    foods.length +
    (minRating ? 1 : 0) +
    (alcohol ? 1 : 0)
  );
}
