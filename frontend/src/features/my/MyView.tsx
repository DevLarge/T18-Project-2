import { useRef } from 'react';
import { Link } from 'react-router';
import { ErrorNotice } from '../../components/ui/ErrorNotice';
import { Skeleton } from '../../components/ui/Skeleton';
import { WineList } from '../../components/ui/WineList';
import { wineCardActions } from '../lists/components/wineCardActions';
import { DemoNotice } from '../auth/components/DemoNotice';
import { formatMonthYear, pluralize } from '../../lib/format';
import { buildSearchUrl } from '../../lib/searchParams';
import type { ListPreview, MyProfileResult } from './api/useMyProfile';
import { ReviewsPreview } from './components/ReviewsPreview';
import { TopFavourites } from './components/TopFavourites';
import { MY_LISTS, type MyListInfo } from './myLists';
import { useRemovalMessage } from './useRemovalMessage';
import styles from './MyView.module.css';

type MyViewProps = MyProfileResult & {
  /** Can be set in tests for stable relative times. */
  now?: Date;
};

/**
 * Presentation of «Min side»: who the user is, the top 4, the newest wines on each list with a
 * link to the whole list, and the user's reviews. Each part is a section with its own h2, so
 * screen reader users can jump between them with the heading keys.
 */
export function MyView({ profile, loading, error, refetch, now }: MyViewProps) {
  return (
    <div className={`container ${styles.page}`}>
      <h1>Min side</h1>

      <p role="status" className="sr-only">
        {loading ? 'Laster siden din …' : ''}
      </p>

      {loading && <Skeleton rows={3} />}

      {error && !profile && (
        <ErrorNotice
          message="Vi fikk ikke hentet siden din akkurat nå."
          error={error}
          onRetry={refetch}
        />
      )}

      {profile && (
        <>
          <p className={styles.member}>
            <strong>{profile.username}</strong> · Medlem siden {formatMonthYear(profile.createdAt)}
          </p>
          <DemoNotice username={profile.username} />

          <TopFavourites
            wines={profile.topFavourites}
            hasFavourites={profile.lists.FAVOURITE.totalCount > 0}
          />

          {MY_LISTS.map((info) => (
            <ListSection key={info.list} info={info} preview={profile.lists[info.list]} />
          ))}

          <ReviewsPreview
            reviews={profile.reviews.reviews}
            totalCount={profile.reviews.totalCount}
            now={now}
          />
        </>
      )}
    </div>
  );
}

function ListSection({ info, preview }: { info: MyListInfo; preview: ListPreview }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const message = useRemovalMessage(preview.totalCount, headingRef);
  const titleId = `${info.slug}-title`;

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      {/* Layout only: the heading and the count on one line. */}
      <div className={styles.sectionHead}>
        <h2 id={titleId} ref={headingRef}>
          {info.title}
        </h2>
        <p className={styles.count}>{pluralize(preview.totalCount, 'vin', 'viner')}</p>
      </div>

      <p role="status" className="sr-only">
        {message}
      </p>

      {preview.totalCount === 0 ? (
        <p className={styles.empty}>
          {info.empty} <Link to={buildSearchUrl()}>Utforsk viner</Link>
        </p>
      ) : (
        <>
          <WineList
            renderActions={wineCardActions}
            wines={preview.wines}
            headingLevel="h3"
            label={info.label}
            layout="row"
          />
          <p className={styles.seeAll}>
            <Link to={`/mine/${info.slug}`}>{info.seeAll(preview.totalCount)}</Link>
          </p>
        </>
      )}
    </section>
  );
}
