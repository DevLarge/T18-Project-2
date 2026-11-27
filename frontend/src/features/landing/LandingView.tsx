import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { wineCardActions } from '../lists/components/wineCardActions';
import { buildSearchUrl } from '../../lib/searchParams';
import type { LandingResult } from './api/useLandingData';
import { CategoryList } from './components/CategoryList';
import { Hero } from './components/Hero';
import { HowItWorks } from './components/HowItWorks';
import { RecentReviews } from './components/RecentReviews';
import { Section } from './components/Section';
import styles from './LandingView.module.css';

type LandingViewProps = Omit<LandingResult, 'refetch'> & {
  refetch?: () => void;
  /** Set in tests for stable relative times. */
  now?: Date;
};

/**
 * The landing page as pure presentation. It gets its data as props, so it can be
 * tested without a network.
 *
 * The hero and «Slik fungerer Kork & Krone» are static and show at once;
 * the sections with data have their own loading, error and empty states.
 */
export function LandingView({ data, loading, error, refetch, now }: LandingViewProps) {
  return (
    <>
      <Hero stats={data?.stats} showStats={!error} />

      {/* The live region is always in the DOM, so changes are announced (WCAG 4.1.3). */}
      <p role="status" className="sr-only">
        {loading ? 'Laster viner …' : ''}
      </p>

      {error ? (
        <ErrorNotice
          className={`container ${styles.error}`}
          message="Vi fikk ikke hentet vinene akkurat nå."
          error={error}
          onRetry={refetch}
        />
      ) : (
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
      )}

      {/* Static, so it shows also when the wines cannot load. */}
      <HowItWorks />

      {!error && (
        <>
          <Section
            id="favorites"
            title="Best vurdert"
            description="Høyest rangert av vinfellesskapet i X-Wines."
            more={{ to: buildSearchUrl({ sort: 'rating' }), label: 'Se hele topplisten' }}
          >
            {data ? (
              data.topRated.length > 0 ? (
                <WineList renderActions={wineCardActions} wines={data.topRated} />
              ) : (
                <p className={styles.empty}>Vi fant ingen viner å vise akkurat nå.</p>
              )
            ) : (
              <Skeleton rows={6} />
            )}
          </Section>

          {/* Hidden until the API has reviews, so the page does not promise content it lacks. */}
          {data && data.recentReviews.length > 0 && (
            <Section
              id="recent"
              title="Nylig dømt"
              description="De siste dommene fra studenter på Kork & Krone."
            >
              <RecentReviews reviews={data.recentReviews} now={now} />
            </Section>
          )}
        </>
      )}
    </>
  );
}
