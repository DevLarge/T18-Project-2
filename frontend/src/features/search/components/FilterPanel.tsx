import { useId, useRef, useState, type ChangeEvent } from 'react';
import { flushSync } from 'react-dom';
import { useOnlineStatus } from '../../../hooks/useOnlineStatus';
import { classifyError, ERROR_DETAILS, isRetryable } from '../../../lib/errors';
import { pluralize } from '../../../lib/format';
import {
  RATING_OPTIONS,
  toggleValue,
  type AlcoholLevel,
  type SearchState,
} from '../../../lib/searchParams';
import type { FilterGroup as Group } from '../api/toFilterGroups';
import { ALCOHOL_LABELS, ratingLabel } from '../filterLabels';
import styles from './FilterPanel.module.css';

/** The number of values shown in a group before "Vis alle". */
const COLLAPSED_COUNT = 6;

interface FilterPanelProps {
  state: SearchState;
  groups: Group[];
  error: Error | undefined;
  onRetry?: () => void;
  onChange: (changes: Partial<SearchState>) => void;
}

/** The filters themselves. The same panel is used in the sidebar and in the mobile dialog. */
export function FilterPanel({ state, groups, error, onRetry, onChange }: FilterPanelProps) {
  return (
    <div className={styles.panel}>
      {error && <FiltersError error={error} onRetry={onRetry} />}

      {groups.map((group) =>
        group.options.length > 0 ? (
          <FilterGroup
            key={group.key}
            group={group}
            onToggle={(value) =>
              onChange({ [group.key]: toggleValue(state[group.key] as string[], value) })
            }
          />
        ) : null,
      )}

      <SelectFilter
        label="Vurdering"
        value={state.minRating?.toString() ?? ''}
        onChange={(event) => onChange({ minRating: Number(event.target.value) || undefined })}
      >
        <option value="">Alle vurderinger</option>
        {RATING_OPTIONS.map((rating) => (
          <option key={rating} value={rating}>
            {ratingLabel(rating)}
          </option>
        ))}
      </SelectFilter>

      <SelectFilter
        label="Alkohol"
        value={state.alcohol ?? ''}
        onChange={(event) =>
          onChange({ alcohol: (event.target.value as AlcoholLevel) || undefined })
        }
      >
        <option value="">Alle styrker</option>
        {(Object.keys(ALCOHOL_LABELS) as AlcoholLevel[]).map((level) => (
          <option key={level} value={level}>
            {ALCOHOL_LABELS[level]}
          </option>
        ))}
      </SelectFilter>
    </div>
  );
}

function FilterGroup({ group, onToggle }: { group: Group; onToggle: (value: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const toggleRef = useRef<HTMLButtonElement>(null);
  const searchId = useId();
  const listId = useId();
  const { legend, options } = group;

  const term = query.trim().toLocaleLowerCase('nb');
  // A selected value is always visible when collapsed, so what filters the result is never hidden.
  const visible = expanded
    ? options.filter((option) => option.label.toLocaleLowerCase('nb').includes(term))
    : options.filter((option, index) => index < COLLAPSED_COUNT || option.selected);

  function toggle() {
    if (!expanded) {
      setExpanded(true);
      return;
    }
    // Render the shorter list first, so the button is where it ends up before we scroll to it.
    // Otherwise the user would be left far below the group they just closed.
    flushSync(() => {
      setExpanded(false);
      setQuery('');
    });
    toggleRef.current?.scrollIntoView?.({ block: 'nearest' });
  }

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {expanded && (
        <div className={styles.search}>
          <label htmlFor={searchId} className="sr-only">
            Søk i {legend}
          </label>
          <input
            id={searchId}
            type="search"
            value={query}
            placeholder={`Søk i ${legend.toLocaleLowerCase('nb')}`}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      )}
      {expanded && visible.length === 0 && (
        <p className={styles.noMatch}>Ingen treff på «{query.trim()}».</p>
      )}
      {/* The expanded list scrolls by itself, so the page does not grow by up to 40 values. */}
      <ul
        id={listId}
        role="list"
        className={`${styles.options} ${expanded ? styles.scrollable : ''}`}
      >
        {visible.map((option) => (
          <li key={option.value}>
            <label className={styles.option}>
              <input
                type="checkbox"
                checked={option.selected}
                aria-label={`${option.label}, ${pluralize(option.count, 'vin', 'viner')}`}
                onChange={() => onToggle(option.value)}
              />
              <span className={styles.optionLabel}>{option.label}</span>
              <span className={styles.count}>{option.count}</span>
            </label>
          </li>
        ))}
      </ul>
      {options.length > COLLAPSED_COUNT && (
        <button
          ref={toggleRef}
          type="button"
          className={styles.expand}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={toggle}
        >
          {expanded ? `Vis færre i ${legend}` : `Vis alle i ${legend} (${options.length})`}
        </button>
      )}
    </fieldset>
  );
}

interface SelectFilterProps {
  label: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}

function SelectFilter({ label, value, onChange, children }: SelectFilterProps) {
  const id = useId();
  return (
    <div className={styles.select}>
      <label htmlFor={id} className={styles.legend}>
        {label}
      </label>
      <select id={id} value={value} onChange={onChange}>
        {children}
      </select>
    </div>
  );
}

/**
 * A quiet notice: the search results still work without the filters, and a failing
 * search already has its own alert, so this one is not announced on its own.
 */
function FiltersError({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const online = useOnlineStatus();
  const kind = classifyError(error, online);

  return (
    <div className={styles.error} data-kind={kind}>
      <p>
        <strong>Vi fikk ikke hentet filtrene.</strong> {ERROR_DETAILS[kind]}
      </p>
      {onRetry && isRetryable(kind) && (
        // Its own name, since the search results can have a «Prøv igjen» button at the same time.
        <button type="button" className={styles.retry} onClick={onRetry}>
          Hent filtrene igjen
        </button>
      )}
    </div>
  );
}
