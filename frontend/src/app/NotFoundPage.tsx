import { Link } from 'react-router';
import { EmptyState } from '../components/ui/EmptyState';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { buildSearchUrl } from '../lib/searchParams';

/** The page for addresses that do not exist. The header search is shown here as well. */
export default function NotFoundPage() {
  useDocumentTitle('Fant ikke siden');
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
      <EmptyState
        icon="signpost"
        title="Fant ikke siden"
        titleAs="h1"
        actions={
          <>
            <Link to="/">Til forsiden</Link>
            <Link to={buildSearchUrl()}>Utforsk viner</Link>
          </>
        }
      >
        <p>Lenken kan være feil eller utdatert. Prøv søket øverst, eller gå videre herfra.</p>
      </EmptyState>
    </div>
  );
}
