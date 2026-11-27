import { useEffect } from 'react';

const SITE_NAME = 'Kork & Krone';

/** A unique page title per view (WCAG 2.4.2). Screen readers read it on a page change. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} – ${SITE_NAME}` : `${SITE_NAME} – vin anmeldt av studenter`;
  }, [title]);
}
