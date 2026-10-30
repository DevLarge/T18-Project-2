import { useEffect } from 'react';

const SITE_NAME = 'Kork & Krone';

/** Unik sidetittel per visning (WCAG 2.4.2). Skjermlesere leser den ved sidebytte. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} – ${SITE_NAME}` : `${SITE_NAME} – vin anmeldt av studenter`;
  }, [title]);
}
