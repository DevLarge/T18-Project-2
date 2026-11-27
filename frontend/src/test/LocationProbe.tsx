import { useLocation } from 'react-router';

/** Shows the current URL, so tests can check where the user ended up. */
export function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{location.pathname + location.search}</span>;
}
