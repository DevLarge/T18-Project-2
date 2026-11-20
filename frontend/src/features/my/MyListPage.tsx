import { Link, useParams } from 'react-router';
import { EmptyState } from '../../components/ui/EmptyState';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useMyWineList } from '../lists/api/useMyWineList';
import { listBySlug, type MyListInfo } from './myLists';
import { MyListView } from './MyListView';

/** Route component for `/mine/:list`, behind RequireAuth: one whole list, a page at a time. */
export default function MyListPage() {
  const info = listBySlug(useParams().list);
  return info ? <KnownList info={info} /> : <UnknownList />;
}

function KnownList({ info }: { info: MyListInfo }) {
  useDocumentTitle(info.title);
  return <MyListView info={info} result={useMyWineList(info.list)} />;
}

function UnknownList() {
  useDocumentTitle('Fant ikke listen');
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
      <EmptyState
        icon="signpost"
        title="Fant ikke listen"
        titleAs="h1"
        actions={<Link to="/mine">Til Min side</Link>}
      >
        <p>Listene dine er Favoritter, Vil prøve og Har prøvd. Du finner alle på Min side.</p>
      </EmptyState>
    </div>
  );
}
