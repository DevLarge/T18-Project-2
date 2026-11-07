import { formatCountry } from '../../../lib/format';
import { toWineSummary, type ApiWine } from '../../../lib/mapWine';
import type { WineDetails } from '../../../lib/types';
import { acidityLabel, bodyLabel, foodLabel, styleLabel } from '../../../lib/wineLabels';

/** The wine fields WINE_QUERY reads from the API. */
export interface ApiWineDetails extends ApiWine {
  countryCode: string | null;
  regionName: string | null;
  website: string | null;
  elaborate: string | null;
  harmonize: string[];
  abv: number | null;
  body: string | null;
  acidity: string | null;
  vintages: number[];
}

/** One year, or a range when there are several. A wine can have more than 70 vintages. */
function describeVintages(vintages: number[]): string | null {
  if (vintages.length === 0) return null;
  const first = Math.min(...vintages);
  const last = Math.max(...vintages);
  return first === last ? String(first) : `${first}–${last}`;
}

/** The website comes from the dataset, so only plain web addresses become links. */
const safeWebsite = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

/** Returns null for a wine with an unknown type, like `toWineSummary`. */
export function toWineDetails(wine: ApiWineDetails): WineDetails | null {
  const summary = toWineSummary(wine);
  if (!summary) return null;

  return {
    ...summary,
    country: wine.countryCode ? formatCountry(wine.countryCode, summary.country) : summary.country,
    region: wine.regionName,
    abv: wine.abv,
    body: wine.body && bodyLabel(wine.body),
    acidity: wine.acidity && acidityLabel(wine.acidity),
    style: wine.elaborate && styleLabel(wine.elaborate),
    foods: wine.harmonize.map((value) => ({ value, label: foodLabel(value) })),
    vintages: describeVintages(wine.vintages),
    website: safeWebsite(wine.website),
  };
}
