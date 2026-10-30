import { Link } from 'react-router';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** Midlertidig side for ruter som ikke er laget ennå (/vin/:id, /mine) og 404. */
export default function PlaceholderPage({ title, text }: { title: string; text: string }) {
  useDocumentTitle(title);
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
      <h1>{title}</h1>
      <p style={{ marginBlock: 'var(--space-3)' }}>{text}</p>
      <Link to="/">Tilbake til forsiden</Link>
    </div>
  );
}
