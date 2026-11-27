import { WineList } from '../../../components/ui/WineList';
import { wineCardActions } from '../../lists/components/wineCardActions';
import { useSimilarWines } from '../api/useSimilarWines';
import type { WineDetails } from '../../../lib/types';
import styles from './SimilarWines.module.css';

/** A few wines like this one. Hidden when there is nothing to show. */
export function SimilarWines({ wine }: { wine: WineDetails }) {
  const wines = useSimilarWines(wine);
  if (wines.length === 0) return null;

  const grape = wine.grapes[0];

  return (
    <section className={styles.section} aria-labelledby="similar-title">
      <h2 id="similar-title">Liknende viner</h2>
      <p className={styles.note}>
        {grape ? `Andre viner med ${grape}.` : 'Andre viner av samme type.'}
      </p>
      <WineList
        renderActions={wineCardActions}
        wines={wines}
        headingLevel="h3"
        label="Liknende viner"
      />
    </section>
  );
}
