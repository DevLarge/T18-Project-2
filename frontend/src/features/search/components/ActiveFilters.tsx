import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ChipLink } from '../../../components/ui/Chip';
import { isFocusLost } from '../../../lib/focus';
import { buildSearchUrl, toggleValue, type SearchState } from '../../../lib/searchParams';
import type { FilterGroup } from '../api/toFilterGroups';
import { ALCOHOL_LABELS, ratingLabel } from '../filterLabels';
import styles from './ActiveFilters.module.css';

interface ActiveFiltersProps {
  state: SearchState;
  groups: FilterGroup[];
}

/** The selected filters as links, since removing one changes the URL. */
export function ActiveFilters({ state, groups }: ActiveFiltersProps) {
  const chips = [
    ...groups.flatMap(({ key, options }) =>
      options
        .filter((option) => option.selected)
        .map((option) => ({
          label: option.label,
          without: { [key]: toggleValue(state[key] as string[], option.value) },
        })),
    ),
    ...(state.minRating
      ? [{ label: ratingLabel(state.minRating), without: { minRating: undefined } }]
      : []),
    ...(state.alcohol
      ? [{ label: ALCOHOL_LABELS[state.alcohol], without: { alcohol: undefined } }]
      : []),
  ];

  const listRef = useRef<HTMLUListElement>(null);
  const removedIndex = useRef<number | null>(null);

  // The removed chip is gone, so focus moves to the one that took its place, or to the
  // one before it. With no chips left, the search page moves focus to its h1.
  useEffect(() => {
    const index = removedIndex.current;
    if (index === null) return;
    removedIndex.current = null;
    const links = listRef.current?.querySelectorAll('a');
    if (!links?.length || !isFocusLost()) return;
    links[Math.min(index, links.length - 1)].focus();
  });

  if (chips.length === 0) return null;

  return (
    <div className={styles.active}>
      <ul role="list" ref={listRef} aria-label="Aktive filtre" className={styles.list}>
        {chips.map(({ label, without }, index) => (
          <li key={label}>
            <ChipLink
              to={buildSearchUrl({ ...state, ...without })}
              label={`Fjern filteret ${label}`}
              onClick={() => {
                removedIndex.current = index;
              }}
            >
              {label} <span aria-hidden="true">×</span>
            </ChipLink>
          </li>
        ))}
      </ul>
      <Link to={buildSearchUrl({ q: state.q, sort: state.sort })}>Nullstill filtre</Link>
    </div>
  );
}
