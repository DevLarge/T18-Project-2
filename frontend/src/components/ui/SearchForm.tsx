import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { buildSearchUrl } from '../../lib/searchParams';
import styles from './SearchForm.module.css';

interface SearchFormProps {
  /** Synlig ledetekst. Placeholder er ikke en label (WCAG 1.3.1 / 3.3.2). */
  label: string;
  /** Skjul ledeteksten visuelt (den leses fortsatt av skjermlesere). */
  hideLabel?: boolean;
  placeholder?: string;
  defaultValue?: string;
  size?: 'md' | 'lg';
  /** Navn på søkelandemerket – må være unikt hvis flere søk vises samtidig. */
  landmarkLabel?: string;
  /** Styrer feltet utenfra. Uten denne holder skjemaet teksten selv. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Erstatter navigasjonen til søkesiden, for skjema som allerede står der. */
  onSubmit?: () => void;
}

/**
 * Fritekstsøk som sender brukeren til søkesiden med `?q=` i URL-en.
 * Debounce/forslag mens man skriver hører hjemme på søkesiden, ikke her:
 * forsiden sender bare én navigasjon ved innsending (null nettverkskall).
 */
export function SearchForm({
  label,
  hideLabel = false,
  placeholder = 'Navn, drue, region eller vingård',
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
        <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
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
          Søk
        </button>
      </div>
    </form>
  );
}
