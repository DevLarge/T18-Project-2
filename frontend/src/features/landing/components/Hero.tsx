import { Bottle } from '../../../components/ui/Bottle';
import { HeroSearch } from './HeroSearch';
import { SearchSuggestions } from './SearchSuggestions';
import styles from './Hero.module.css';

export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.text}>
          <p className={styles.eyebrow}>Vinregister drevet av studenter</p>
          <h1 id="hero-title" className={styles.title}>
            Finn vinen medstudentene dine faktisk liker
          </h1>
          <p className={styles.lead}>
            Kork &amp; Krone samler over 100 000 viner med vurderinger fra et stort vinfellesskap –
            og dommene fra studenter som deg. Søk, se hva andre mener, og gi din egen dom.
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
