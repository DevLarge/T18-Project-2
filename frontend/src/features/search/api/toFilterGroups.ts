import { formatCountry } from '../../../lib/format';
import { toWineType } from '../../../lib/mapWine';
import type { SearchState } from '../../../lib/searchParams';
import type { WineType } from '../../../lib/types';
import { foodLabel } from '../../../lib/wineLabels';
import { WINE_TYPE_ORDER, WINE_TYPES } from '../../../lib/wineTypes';

interface ApiFilterOption {
  value: string;
  label: string;
  count: number;
}

/** The response from FILTER_OPTIONS_QUERY. */
export interface FilterOptionsData {
  filterOptions: {
    types: ApiFilterOption[];
    countries: ApiFilterOption[];
    grapes: ApiFilterOption[];
    harmonize: ApiFilterOption[];
  };
}

export interface FilterOption {
  /** What goes in the URL. */
  value: string;
  label: string;
  count: number;
  selected: boolean;
}

export type FilterKey = 'types' | 'countries' | 'grapes' | 'foods';

export interface FilterGroup {
  key: FilterKey;
  legend: string;
  options: FilterOption[];
}

/**
 * Marks what is selected. A selected value with no hits is missing from the API response,
 * but it must stay in the list, or the user could not remove it again.
 */
function withSelected(
  options: Omit<FilterOption, 'selected'>[],
  selected: string[] = [],
  labelOf: (value: string) => string,
): FilterOption[] {
  const known = new Set(options.map((option) => option.value));
  const missing = selected
    .filter((value) => !known.has(value))
    .map((value) => ({ value, label: labelOf(value), count: 0 }));

  return [...missing, ...options].map((option) => ({
    ...option,
    selected: selected.includes(option.value),
  }));
}

function typeOptions(types: ApiFilterOption[] = [], selected: WineType[] = []): FilterOption[] {
  const counts = new Map(types.map(({ value, count }) => [toWineType(value), count]));
  const visible = WINE_TYPE_ORDER.filter((type) => counts.has(type) || selected.includes(type));

  return visible.map((type) => ({
    value: type,
    label: WINE_TYPES[type].label,
    count: counts.get(type) ?? 0,
    selected: selected.includes(type),
  }));
}

/** Builds the groups in the filter panel from the API response and the search state. */
export function toFilterGroups(
  data: FilterOptionsData | undefined,
  state: SearchState,
): FilterGroup[] {
  const { types, countries = [], grapes = [], harmonize = [] } = data?.filterOptions ?? {};
  const countryName = (code: string, fallback = code) => formatCountry(code, fallback);

  return [
    { key: 'types', legend: 'Type', options: typeOptions(types, state.types) },
    {
      key: 'countries',
      legend: 'Land',
      options: withSelected(
        countries.map(({ value, label, count }) => ({
          value,
          label: countryName(value, label),
          count,
        })),
        state.countries,
        countryName,
      ),
    },
    {
      key: 'grapes',
      legend: 'Drue',
      options: withSelected(grapes, state.grapes, (value) => value),
    },
    {
      key: 'foods',
      legend: 'Passer til',
      options: withSelected(
        harmonize.map(({ value, count }) => ({ value, label: foodLabel(value), count })),
        state.foods,
        foodLabel,
      ),
    },
  ];
}
