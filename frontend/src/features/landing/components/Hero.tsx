import { Bottle } from '../../../components/ui/Bottle';
import { HeroSearch } from './HeroSearch';
import { SearchSuggestions } from './SearchSuggestions';
import styles from './Hero.module.css';

export function Hero() {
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
    </section>
  );
}
