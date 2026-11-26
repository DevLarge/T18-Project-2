import { useState, type FormEvent } from 'react';
import { useCombobox } from 'downshift';
import { useNavigate } from 'react-router';
import formStyles from '../../../components/ui/SearchForm.module.css';
import { formatCount } from '../../../lib/format';
import { buildSearchUrl } from '../../../lib/searchParams';
import { WINE_TYPES } from '../../../lib/wineTypes';
import { useWineSuggestions, type WineSuggestion } from '../api/useWineSuggestions';
import styles from './HeroSearch.module.css';

type Suggestion = { kind: 'wine'; wine: WineSuggestion } | { kind: 'all'; query: string };

const LABEL = 'Hva har du lyst til å smake?';

/**
 * The big search field on the landing page, with suggestions while the user types.
 * Downshift gives the WAI-ARIA combobox pattern: arrow keys, Enter, Escape and the
 * right roles. Enter without a highlighted suggestion is a normal search, so the
 * suggestions never stand in the way.
 */
export function HeroSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const { term, wines, totalCount, loading, error } = useWineSuggestions(text);

  // «Se alle treff» is always last. If the suggestions fail, it is the only choice.
  const items: Suggestion[] = term
    ? [...wines.map((wine) => ({ kind: 'wine' as const, wine })), { kind: 'all', query: term }]
    : [];

  const { isOpen, highlightedIndex, getLabelProps, getInputProps, getMenuProps, getItemProps } =
    useCombobox<Suggestion>({
      items,
      inputValue: text,
      // Each choice leaves the page, so nothing is ever kept as selected.
      selectedItem: null,
      itemToString: (item) => (item?.kind === 'wine' ? item.wine.name : (item?.query ?? '')),
      onInputValueChange: ({ inputValue }) => setText(inputValue ?? ''),
      onSelectedItemChange: ({ selectedItem }) => {
        if (selectedItem?.kind === 'wine') {
          navigate(`/vin/${selectedItem.wine.id}`, { state: { from: '/' } });
        } else if (selectedItem) {
          navigate(buildSearchUrl({ q: selectedItem.query }));
        }
      },
      // We announce the suggestions in our own live region below.
      getA11yStatusMessage: () => '',
    });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate(buildSearchUrl({ q: text }));
  }

  const open = isOpen && items.length > 0;
  const status = !open || loading ? '' : statusText(wines.length, Boolean(error));

  return (
    <form
      role="search"
      aria-label="Søk etter vin"
      className={`${formStyles.form} ${formStyles.lg} ${styles.combobox}`}
      onSubmit={handleSubmit}
    >
      <label {...getLabelProps({ className: formStyles.label })}>{LABEL}</label>
      <div className={formStyles.field}>
        <svg className={formStyles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          {...getInputProps({
            className: formStyles.input,
            type: 'search',
            placeholder: 'Navn, drue, region eller vingård',
            autoComplete: 'off',
            enterKeyHint: 'search',
            // Downshift stops Enter whenever the list is open. With nothing highlighted we
            // let it through, so Enter is still a normal search, as in any search field.
            onKeyDown: (event) => {
              if (event.key === 'Enter' && highlightedIndex < 0) {
                (
                  event.nativeEvent as KeyboardEvent & { preventDownshiftDefault?: boolean }
                ).preventDownshiftDefault = true;
              }
            },
          })}
        />
        <button type="submit" className={formStyles.button}>
          Søk
        </button>
      </div>

      {/* Always in the DOM, because Downshift needs the list element even when it is closed. */}
      <ul {...getMenuProps({ className: `${styles.menu} ${open ? styles.open : ''}` })}>
        {open &&
          items.map((item, index) => (
            <li
              key={item.kind === 'wine' ? item.wine.id : 'all'}
              {...getItemProps({
                item,
                index,
                className: `${styles.item} ${highlightedIndex === index ? styles.highlighted : ''}`,
              })}
            >
              {item.kind === 'wine' ? (
                <>
                  <span className={styles.name}>{item.wine.name}</span>
                  <span className={styles.details}>
                    {[WINE_TYPES[item.wine.type].label, item.wine.details]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </>
              ) : (
                <span className={styles.all}>{allLabel(item.query, wines.length, totalCount)}</span>
              )}
            </li>
          ))}
      </ul>

      {/* aria-live, and not role="status", since the landing page already has a status region. */}
      <p className="sr-only" aria-live="polite" data-testid="suggestions-status">
        {status}
      </p>
    </form>
  );
}

function statusText(count: number, failed: boolean): string {
  if (count > 0) return `${count} forslag. Bruk piltastene for å velge.`;
  return failed ? 'Forslag er ikke tilgjengelige. Trykk Enter for å søke.' : 'Ingen forslag.';
}

function allLabel(query: string, shown: number, totalCount: number | undefined): string {
  if (shown === 0 || totalCount === undefined) return `Søk etter «${query}»`;
  return `Se alle ${formatCount(totalCount)} treff for «${query}»`;
}
