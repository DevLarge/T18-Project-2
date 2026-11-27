import type { ReactNode } from 'react';
import { useTheme, type Theme } from '../../hooks/useTheme';
import styles from './ThemeToggle.module.css';

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={styles.icon}>
    {path}
  </svg>
);

const OPTIONS: { value: Theme; label: string; icon: ReactNode }[] = [
  {
    value: 'light',
    label: 'Lys',
    icon: icon(
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
      </>,
    ),
  },
  {
    value: 'dark',
    label: 'Mørk',
    icon: icon(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />),
  },
  {
    value: 'system',
    label: 'System',
    icon: icon(
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M9 20h6M12 16v4" />
      </>,
    ),
  },
];

/** Segmented control for light, dark or system colours. Native radios, so the arrow keys work. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <fieldset className={styles.toggle}>
      <legend className={styles.legend}>Fargetema</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          // title: on wide screens only the icon shows, so the name appears on hover.
          <label key={option.value} className={styles.option} title={option.label}>
            <input
              type="radio"
              name="theme"
              value={option.value}
              checked={theme === option.value}
              onChange={() => setTheme(option.value)}
              className={styles.input}
            />
            <span className={styles.face}>
              {option.icon}
              <span className={styles.text}>{option.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
