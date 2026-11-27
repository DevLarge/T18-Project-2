import type { WineType } from './types';

interface WineTypeMeta {
  /** Display name in the singular, for example on cards. */
  label: string;
  /** Display name in the plural, for example in the category list. */
  plural: string;
  /** The value used in the URL: /sok?type=<slug>. */
  slug: string;
}

export const WINE_TYPES: Record<WineType, WineTypeMeta> = {
  RED: { label: 'Rødvin', plural: 'Rødviner', slug: 'rodvin' },
  WHITE: { label: 'Hvitvin', plural: 'Hvitviner', slug: 'hvitvin' },
  ROSE: { label: 'Rosévin', plural: 'Roséviner', slug: 'rose' },
  SPARKLING: { label: 'Musserende', plural: 'Musserende', slug: 'musserende' },
  DESSERT: { label: 'Dessertvin', plural: 'Dessertviner', slug: 'dessert' },
  FORTIFIED: { label: 'Sterkvin', plural: 'Sterkviner', slug: 'sterkvin' },
};

/** Fixed order in the UI (not alphabetical: the most common first). */
export const WINE_TYPE_ORDER: WineType[] = [
  'RED',
  'WHITE',
  'SPARKLING',
  'ROSE',
  'DESSERT',
  'FORTIFIED',
];

export function wineTypeFromSlug(slug: string | null | undefined): WineType | null {
  if (!slug) return null;
  const match = (Object.keys(WINE_TYPES) as WineType[]).find((t) => WINE_TYPES[t].slug === slug);
  return match ?? null;
}

/** CSS-klassesuffiks for vintype-farger, f.eks. `red` → `--type-red-bg`. */
export function wineTypeToken(type: WineType): string {
  return type.toLowerCase();
}
