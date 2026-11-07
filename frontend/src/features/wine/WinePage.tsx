import { useParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useWine } from './api/useWine';
import { WineView } from './WineView';

/** Route component for `/vin/:id`. Connects the data to the presentation. */
export default function WinePage() {
  const { id = '' } = useParams();
  const result = useWine(id);
  const notFound = !result.loading && !result.error && !result.wine;
  useDocumentTitle(result.wine?.name ?? (notFound ? 'Fant ikke vinen' : 'Vin'));

  return <WineView {...result} notFound={notFound} />;
}
