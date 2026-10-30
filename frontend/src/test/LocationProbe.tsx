import { useLocation } from 'react-router';

/** Viser gjeldende URL slik at tester kan sjekke hvor brukeren havnet. */
export function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}
