import { useId, useState, type ChangeEvent } from 'react';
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
  const { legend, options } = group;
  // A selected value is always visible, so what filters the result can never be hidden.
  const visible = expanded
    ? options
    : options.filter((option, index) => index < COLLAPSED_COUNT || option.selected);

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      <ul role="list" className={styles.options}>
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
          type="button"
          className={styles.expand}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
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
