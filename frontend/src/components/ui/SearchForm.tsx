import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { buildSearchUrl } from '../../lib/searchParams';
import styles from './SearchForm.module.css';

interface SearchFormProps {
  /** Visible label. A placeholder is not a label (WCAG 1.3.1 / 3.3.2). */
  label: string;
  /** Hides the label visually. Screen readers still read it. */
  hideLabel?: boolean;
  placeholder?: string;
  defaultValue?: string;
  /** `sm` is the slim field in the top menu: no icon in the field, and an icon button. */
  size?: 'sm' | 'md' | 'lg';
  /** Name of the search landmark. Must be unique if several searches are shown at once. */
  landmarkLabel?: string;
  /** Controls the field from outside. Without it, the form keeps the text itself. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Replaces the navigation to the search page, for forms that run the search themselves. */
  onSubmit?: () => void;
}

function SearchIcon({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/**
 * A free-text search field. By default it sends the user to the search page with `?q=` in
 * the URL when the form is submitted, and sends no requests while the user types.
 */
export function SearchForm({
  label,
  hideLabel = false,
  placeholder = 'Navn, drue, region',
  defaultValue = '',
  size = 'md',
  landmarkLabel = 'Søk etter vin',
  value,
  onValueChange,
  onSubmit,
}: SearchFormProps) {
  const id = useId();
  const navigate = useNavigate();
  const [ownQuery, setOwnQuery] = useState(defaultValue);
  const query = value ?? ownQuery;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onSubmit) onSubmit();
    else navigate(buildSearchUrl({ q: query }));
  }

  return (
    <form
      role="search"
      aria-label={landmarkLabel}
      className={`${styles.form} ${styles[size]}`}
      onSubmit={handleSubmit}
    >
      <label htmlFor={id} className={hideLabel ? 'sr-only' : styles.label}>
        {label}
      </label>
      <div className={styles.field}>
        {size !== 'sm' && <SearchIcon className={styles.icon} />}
        <input
          id={id}
          className={styles.input}
          type="search"
          name="q"
          value={query}
          onChange={(event) => {
            setOwnQuery(event.target.value);
            onValueChange?.(event.target.value);
          }}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
        />
        <button type="submit" className={styles.button}>
          {size === 'sm' ? (
            <>
              <SearchIcon className={styles.buttonIcon} />
              <span className="sr-only">Søk</span>
            </>
          ) : (
            'Søk'
          )}
        </button>
      </div>
    </form>
  );
}
