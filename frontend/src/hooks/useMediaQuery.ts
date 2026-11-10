import { useCallback, useSyncExternalStore } from 'react';

/** True while a CSS media query matches, for layouts that differ in the DOM and not only in CSS. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener('change', onChange);
      return () => media?.removeEventListener('change', onChange);
    },
    [query],
  );

  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false);
}
