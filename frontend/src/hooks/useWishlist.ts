import { useCallback, useSyncExternalStore } from 'react';

/*
 * «Vil prøve»-liste lagret lokalt i nettleseren.
 *
 * MIDLERTIDIG: Når backend er på plass, byttes innmaten ut med
 * `setListStatus(wineId, status)`-mutasjonen og Apollo-cachen
 * (evt. en reactive var). Signaturen `{ isSaved, toggle }` skal
 * beholdes, slik at WineCard og andre komponenter ikke må endres.
 */
const STORAGE_KEY = 'kk:wishlist';
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    // Privat modus, full lagring eller ødelagt JSON – fall tilbake til tom liste.
    return [];
  }
}

function write(ids: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignorer: lista virker da bare i denne økta.
  }
  listeners.forEach((notify) => notify());
}

let snapshot = '';
function getSnapshot(): string {
  const next = read().join(',');
  if (next !== snapshot) snapshot = next;
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useWishlist(wineId: string) {
  const ids = useSyncExternalStore(subscribe, getSnapshot, () => '');
  const isSaved = ids.split(',').includes(wineId);

  const toggle = useCallback(() => {
    const current = read();
    write(current.includes(wineId) ? current.filter((id) => id !== wineId) : [...current, wineId]);
  }, [wineId]);

  return { isSaved, toggle };
}

/** The whole «Vil prøve» list, newest first. Updates when a heart is clicked. */
export function useWishlistIds(): string[] {
  const ids = useSyncExternalStore(subscribe, getSnapshot, () => '');
  return ids ? ids.split(',').reverse() : [];
}
