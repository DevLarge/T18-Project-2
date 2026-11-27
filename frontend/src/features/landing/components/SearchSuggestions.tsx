import { useState } from 'react';
import { Link } from 'react-router';
import { buildSearchUrl } from '../../../lib/searchParams';
import { pickSuggestionSet } from '../suggestions';
import styles from './SearchSuggestions.module.css';

interface SearchSuggestionsProps {
  /** The accessible name of the list. */
  label: string;
  /** `onBrand` on the wine-red hero, `default` on the page background. */
  tone?: 'default' | 'onBrand';
}

/** A short line of search shortcuts: «Prøv: Til pizza · Riesling · …». */
export function SearchSuggestions({ label, tone = 'default' }: SearchSuggestionsProps) {
  // Picked once per mount, so the terms do not change while the user looks at them.
  const [suggestions] = useState(pickSuggestionSet);

  return (
    <ul
      role="list"
      aria-label={label}
      className={`${styles.list} ${tone === 'onBrand' ? styles.onBrand : ''}`}
    >
      {suggestions.map(({ label: text, search }, index) => (
        <li key={text}>
          {/* Inside the first item, so it wraps with the terms. Screen readers get the list name. */}
          {index === 0 && (
            <span className={styles.lead} aria-hidden="true">
              Prøv:
            </span>
          )}
          <Link to={buildSearchUrl(search)} className={styles.link}>
            {text}
          </Link>
        </li>
      ))}
    </ul>
  );
}
