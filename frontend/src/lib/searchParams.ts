import type { WineType } from './types';
import { WINE_TYPES, wineTypeFromSlug } from './wineTypes';

/**
 * Søketilstanden lever i URL-en (sannhetskilden), slik at den overlever
 * reload, kan deles og fungerer med tilbakeknappen.
 *
 * Søkesiden skal bruke `parseSearchParams` og samme parameternavn.
 */
export const SEARCH_PATH = '/sok';

export type SortOption = 'relevance' | 'rating' | 'reviews' | 'name';

export interface SearchState {
  q?: string;
  type?: WineType;
  country?: string;
  grape?: string;
  /** Matparing, f.eks. «Pizza». Matcher `harmonize` i X-Wines. */
  food?: string;
  sort?: SortOption;
}

/** Fast rekkefølge gir stabile, delbare URL-er og forutsigbare tester. */
const PARAM_ORDER = ['q', 'type', 'land', 'drue', 'mat', 'sort'] as const;

const SORT_OPTIONS: SortOption[] = ['relevance', 'rating', 'reviews', 'name'];

export function toSearchParams(state: SearchState): URLSearchParams {
  const raw: Record<(typeof PARAM_ORDER)[number], string | undefined> = {
    q: state.q?.trim().replace(/\s+/g, ' '),
    type: state.type ? WINE_TYPES[state.type].slug : undefined,
    land: state.country?.trim(),
    drue: state.grape?.trim(),
    mat: state.food?.trim(),
    sort: state.sort && state.sort !== 'relevance' ? state.sort : undefined,
  };
  const params = new URLSearchParams();
  for (const key of PARAM_ORDER) {
    const value = raw[key];
    if (value) params.set(key, value);
  }
  return params;
}

/** Bygger lenke til søkesiden. Tom tilstand gir `/sok` (bla i alt). */
export function buildSearchUrl(state: SearchState = {}): string {
  const query = toSearchParams(state).toString();
  return query ? `${SEARCH_PATH}?${query}` : SEARCH_PATH;
}

export function parseSearchParams(params: URLSearchParams): SearchState {
  const state: SearchState = {};
  const q = params.get('q')?.trim();
  if (q) state.q = q;
  const type = wineTypeFromSlug(params.get('type'));
  if (type) state.type = type;
  const country = params.get('land')?.trim();
  if (country) state.country = country;
  const grape = params.get('drue')?.trim();
  if (grape) state.grape = grape;
  const food = params.get('mat')?.trim();
  if (food) state.food = food;
  const sort = params.get('sort') as SortOption | null;
  if (sort && SORT_OPTIONS.includes(sort)) state.sort = sort;
  return state;
}
