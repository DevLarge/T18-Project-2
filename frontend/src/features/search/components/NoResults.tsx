import { Link } from 'react-router';
import { ChipLink } from '../../../components/ui/Chip';
import { EmptyState } from '../../../components/ui/EmptyState';
import { activeFilterCount, buildSearchUrl, type SearchState } from '../../../lib/searchParams';
import { SUGGESTIONS } from '../../landing/suggestions';
import styles from './NoResults.module.css';

/**
 * What the search page shows when nothing matches. The advice depends on why: a search word
 * that matches nothing, filters that leave nothing, or both together.
 */
export function NoResults({ state }: { state: SearchState }) {
  const { q, sort } = state;
  const hasFilters = activeFilterCount(state) > 0;
  const allWines = <Link to={buildSearchUrl()}>Se alle viner</Link>;

  if (q && hasFilters) {
    return (
      <EmptyState
        icon="search"
        title={`Ingen viner passer til «${q}» med filtrene du har valgt.`}
        actions={
          <>
            <Link to={buildSearchUrl({ q, sort })}>Søk etter «{q}» uten filtre</Link>
            {allWines}
          </>
        }
      >
        <p>Filtrene snevrer inn søket. Fjern ett av dem, eller søk uten filtre.</p>
      </EmptyState>
    );
  }

  if (q) {
    return (
      <EmptyState icon="search" title={`Ingen viner passer til «${q}».`} actions={allWines}>
        <p>
          Søket ser etter ordet i navn, vingård, region og drue. Sjekk stavemåten, eller prøv et
          kortere ord.
        </p>
        <p>Eller start med et av disse:</p>
        <ul role="list" aria-label="Forslag" className={styles.suggestions}>
          {SUGGESTIONS.map(({ label, search }) => (
            <li key={label}>
              <ChipLink to={buildSearchUrl(search)}>{label}</ChipLink>
            </li>
          ))}
        </ul>
      </EmptyState>
    );
  }

  return (
    <EmptyState
      icon="search"
      title="Ingen viner passer til valgene dine."
      actions={<Link to={buildSearchUrl({ sort })}>Nullstill filtre</Link>}
    >
      <p>Prøv å fjerne ett eller flere av filtrene.</p>
    </EmptyState>
  );
}
