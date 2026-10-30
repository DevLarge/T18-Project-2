import type { SearchState } from '../../lib/searchParams';

/** Forslag som snarveier inn i søket. Lagt her så de er enkle å endre/teste. */
export const SUGGESTIONS: { label: string; search: SearchState }[] = [
  { label: 'Til pizza', search: { food: 'Pizza' } },
  { label: 'Riesling', search: { grape: 'Riesling' } },
  { label: 'Italiensk rødvin', search: { type: 'RED', country: 'Italia' } },
  { label: 'Bobler til feiring', search: { type: 'SPARKLING' } },
  { label: 'Best likt av studenter', search: { sort: 'rating' } },
];
