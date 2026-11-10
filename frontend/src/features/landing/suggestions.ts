import type { SearchState } from '../../lib/searchParams';

/** Forslag som snarveier inn i søket. Lagt her så de er enkle å endre/teste. */
export const SUGGESTIONS: { label: string; search: SearchState }[] = [
  { label: 'Til pizza', search: { foods: ['Pizza'] } },
  { label: 'Riesling', search: { grapes: ['Riesling'] } },
  { label: 'Italiensk rødvin', search: { types: ['RED'], countries: ['IT'] } },
  { label: 'Bobler til feiring', search: { types: ['SPARKLING'] } },
  { label: 'Best likt av studenter', search: { sort: 'rating' } },
];
