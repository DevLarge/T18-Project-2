import type { WineListSort } from '../lists/api/myWineListQuery';

/**
 * The orders of the list pages on «Min side», in the order the select shows them. The order
 * lives in the URL as `?sortering=`, in Norwegian like the other addresses on the site. The
 * newest first is the default and has no value, so `/mine/favoritter` stays as it was.
 */
export const LIST_SORTS: {
  sort: WineListSort;
  /** The value in `?sortering=`. Only lowercase letters and dashes, as the wine page's back link expects. */
  param: string | null;
  label: string;
  /** How the live region says the order, after «Viser 3 av 7 viner, …». */
  spoken: string;
}[] = [
  { sort: 'NEWEST', param: null, label: 'Sist lagt til', spoken: 'sist lagt til først' },
  { sort: 'OWN_RATING', param: 'din-dom', label: 'Din dom', spoken: 'sortert etter din dom' },
  {
    sort: 'COMMUNITY_RATING',
    param: 'best-vurdert',
    label: 'Best vurdert',
    spoken: 'best vurdert først',
  },
  { sort: 'NAME', param: 'navn', label: 'Navn A–Å', spoken: 'sortert etter navn' },
];

export const SORT_PARAM = 'sortering';

/** The order in the URL. A missing or unknown value is the newest first. */
export function sortFromParams(params: URLSearchParams): WineListSort {
  const value = params.get(SORT_PARAM);
  return LIST_SORTS.find((option) => value !== null && option.param === value)?.sort ?? 'NEWEST';
}

/** The search params for an order: none for the newest first. */
export function paramsForSort(sort: WineListSort): Record<string, string> {
  const param = LIST_SORTS.find((option) => option.sort === sort)?.param;
  return param ? { [SORT_PARAM]: param } : {};
}

export function sortOption(sort: WineListSort) {
  return LIST_SORTS.find((option) => option.sort === sort) ?? LIST_SORTS[0];
}
