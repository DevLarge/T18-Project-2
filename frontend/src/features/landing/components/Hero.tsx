import { Bottle } from '../../../components/ui/Bottle';
import type { LandingStats } from '../../../lib/types';
import { HeroSearch } from './HeroSearch';
import { SearchSuggestions } from './SearchSuggestions';
import { StatsBar } from './StatsBar';
import styles from './Hero.module.css';

interface HeroProps {
  /** The key figures. Undefined while they load. */
  stats?: LandingStats;
  /** False when the data failed to load, so the line for the figures is not shown. */
  showStats?: boolean;
}

export function Hero({ stats, showStats = true }: HeroProps) {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.text}>
          <p className={styles.eyebrow}>Vinregister for studenter</p>
          <h1 id="hero-title" className={styles.title}>
            Finn vinen medstudentene dine <em>faktisk</em> liker
          </h1>
          <p className={styles.lead}>
            Over 100 000 viner, vurdert av et stort vinfellesskap – og av studenter som deg.
          </p>

          <div className={styles.search}>
            <HeroSearch />
          </div>

          <SearchSuggestions label="Forslag til søk" tone="onBrand" />
        </div>

        <div className={styles.art} aria-hidden="true">
          <Bottle type="WHITE" size={170} className={styles.bottleBack} />
          <Bottle type="RED" size={220} className={styles.bottleFront} />
          <Bottle type="ROSE" size={150} className={styles.bottleSide} />
        </div>
      </div>

      {/* The space is kept while the figures load, so the page does not jump when they come. */}
      {showStats && (
        <div className={`container ${styles.stats}`}>{stats && <StatsBar stats={stats} />}</div>
      )}
    </section>
  );
}
