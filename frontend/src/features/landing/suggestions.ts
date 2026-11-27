import type { SearchState } from '../../lib/searchParams';

/** Suggestions as shortcuts into the search. Kept here so they are easy to change and test. */
export const SUGGESTIONS: { label: string; search: SearchState }[] = [
  { label: 'Til pizza', search: { foods: ['Pizza'] } },
  { label: 'Riesling', search: { grapes: ['Riesling'] } },
  { label: 'Italiensk rødvin', search: { types: ['RED'], countries: ['IT'] } },
  { label: 'Bobler til feiring', search: { types: ['SPARKLING'] } },
  { label: 'Best likt av studenter', search: { sort: 'rating' } },
];
