import type { WineType } from './types';

interface WineTypeMeta {
  /** Visningsnavn i entall, f.eks. på kort. */
  label: string;
  /** Visningsnavn i flertall, f.eks. i kategorilisten. */
  plural: string;
  /** Verdien som brukes i URL-en: /sok?type=<slug>. */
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

/** Fast rekkefølge i UI (ikke alfabetisk – de vanligste først). */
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
