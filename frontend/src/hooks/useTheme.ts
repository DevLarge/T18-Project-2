import { useCallback, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark' | 'system';

export const THEME_STORAGE_KEY = 'theme';

/** Anything that is not a known choice (missing, old or edited by hand) means «system». */
export function parseTheme(value: string | null): Theme {
  return value === 'light' || value === 'dark' ? value : 'system';
}

function readStoredTheme(): Theme {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    // Storage can be blocked (private mode, strict settings). The site then follows the system.
    return 'system';
  }
}

/**
 * Sets data-theme on <html>, which tokens.css turns into color-scheme. «system» removes the
 * attribute, so the browser follows the operating system. The inline script in index.html does
 * the same before first paint, so the page does not flash the wrong colours.
 */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

/** The visitor's colour theme choice, kept in localStorage. */
export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The choice still applies until the page is closed.
    }
  }, []);

  return { theme, setTheme };
}
