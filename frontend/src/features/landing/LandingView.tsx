import { WineCard } from '../../components/ui/WineCard';
import { buildSearchUrl } from '../../lib/searchParams';
import type { LandingResult } from './api/useLandingData';
import { CategoryList } from './components/CategoryList';
import { Hero } from './components/Hero';
import { HowItWorks } from './components/HowItWorks';
import { RecentReviews } from './components/RecentReviews';
import { Section } from './components/Section';
import { StatsBar } from './components/StatsBar';
import styles from './LandingView.module.css';

type LandingViewProps = Omit<LandingResult, 'refetch'> & {
  refetch?: () => void;
  /** Settes i tester for stabile relative tidspunkter. */
  now?: Date;
};

/**
 * Ren presentasjon av forsiden. Får data inn som props, så den kan
 * testes uten nettverk og gjenbrukes uendret når Apollo kobles på.
 *
 * Hero og «Slik fungerer det» er statiske og vises med én gang;
 * de datadrevne seksjonene har egne laste-, feil- og tomtilstander.
 */
export function LandingView({ data, loading, error, refetch, now }: LandingViewProps) {
  return (
    <>
      <Hero />

      {/* Live-region finnes alltid i DOM-en, så endringer annonseres (WCAG 4.1.3). */}
      <p role="status" className="sr-only">
        {loading ? 'Laster favoritter og nye dommer …' : ''}
      </p>

      {data && <StatsBar stats={data.stats} />}

      <HowItWorks />

      {error ? (
        <div className={`container ${styles.error}`} role="alert">
          <p>Vi fikk ikke hentet favorittene og de nyeste dommene akkurat nå.</p>
          {refetch && (
            <button type="button" className={styles.retry} onClick={refetch}>
              Prøv igjen
            </button>
          )}
        </div>
      ) : (
        <>
          <Section
            id="categories"
            title="Utforsk etter type"
            more={{ to: buildSearchUrl(), label: 'Se alle viner' }}
          >
            {data ? (
              <CategoryList categories={data.categories} />
            ) : (
              <Skeleton rows={1} tall={false} />
            )}
          </Section>

          <Section
            id="favorites"
            title="Medstudentenes favoritter"
            description="Høyest rangert av studenter, blant viner med minst tre dommer."
            more={{ to: buildSearchUrl({ sort: 'rating' }), label: 'Se hele topplisten' }}
          >
            {data ? (
              data.topRated.length > 0 ? (
                <ul className={styles.grid}>
                  {data.topRated.map((wine) => (
                    <li key={wine.id}>
                      <WineCard wine={wine} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.empty}>Ingen viner har fått nok dommer ennå.</p>
              )
            ) : (
              <Skeleton rows={6} />
            )}
          </Section>

          <Section
            id="recent"
            title="Nylig dømt"
            description="De siste terningkastene fra studenter på Kork & Krone."
          >
            {data ? (
              <RecentReviews reviews={data.recentReviews} now={now} />
            ) : (
              <Skeleton rows={3} tall={false} />
            )}
          </Section>
        </>
      )}
    </>
  );
}

function Skeleton({ rows, tall = true }: { rows: number; tall?: boolean }) {
  return (
    <div className={styles.grid} aria-hidden="true" data-testid="skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`${styles.skeleton} ${tall ? styles.tall : ''}`} />
      ))}
    </div>
  );
}
