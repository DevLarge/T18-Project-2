import { ChipLink } from '../../../components/ui/Chip';
import { Bottle } from '../../../components/ui/Bottle';
import { SearchForm } from '../../../components/ui/SearchForm';
import { buildSearchUrl } from '../../../lib/searchParams';
import { SUGGESTIONS } from '../suggestions';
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
            <SearchForm
              label="Hva har du lyst til å smake?"
              size="lg"
              landmarkLabel="Søk etter vin"
            />
          </div>

          <div className={styles.suggestions}>
            <h2 id="suggestions-title" className="sr-only">
              Forslag til søk
            </h2>
            <ul role="list" aria-labelledby="suggestions-title" className={styles.chips}>
              {SUGGESTIONS.map((s) => (
                <li key={s.label}>
                  <ChipLink to={buildSearchUrl(s.search)} tone="onBrand">
                    {s.label}
                  </ChipLink>
                </li>
              ))}
            </ul>
          </div>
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
