import type { WineSummary } from '../../../lib/types';
import { WineCardListButtons } from './WineCardListButtons';

/** The heart and the bookmark for a wine card. For the `renderActions` prop of WineList. */
export const wineCardActions = (wine: WineSummary) => (
  <WineCardListButtons wineId={wine.id} wineName={wine.name} />
);
