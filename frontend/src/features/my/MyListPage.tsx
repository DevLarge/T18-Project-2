import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EmptyState } from '../../components/ui/EmptyState';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import type { WineListSort } from '../lists/api/myWineListQuery';
import { useMyWineList } from '../lists/api/useMyWineList';
import { paramsForSort, sortFromParams } from './listSort';
import { listBySlug, type MyListInfo } from './myLists';
import { MyListView } from './MyListView';

/**
 * Route component for `/mine/:list`, behind RequireAuth: one whole list, a page at a time. The
 * order lives in the URL (`?sortering=navn`), like on `/mine/dommer`, so it survives a reload.
 */
export default function MyListPage() {
  const info = listBySlug(useParams().list);
  // The key gives another list its own state, read from its own URL.
  return info ? <KnownList key={info.slug} info={info} /> : <UnknownList />;
}

function KnownList({ info }: { info: MyListInfo }) {
  useDocumentTitle(info.title);
  const [params, setParams] = useSearchParams();
  /*
   * The order is kept in state, not only in the URL. React Router changes the URL in a
   * transition, a moment later. Until then React puts a select back to the value it was given,
   * so a second arrow key press would start from the old order and be lost. The URL is read when
   * the page opens (after a reload, or from a link) and written on every change. Nothing else
   * changes `?sortering=` while the page is open, so the two cannot differ for long.
   */
  const [sort, setSort] = useState(() => sortFromParams(params));

  function changeSort(next: WineListSort) {
    setSort(next);
    // Replace, not push: the back button leaves the page instead of stepping through the orders.
    setParams(paramsForSort(next), { replace: true });
  }

  return (
    <MyListView
      info={info}
      sort={sort}
      onChangeSort={changeSort}
      result={useMyWineList(info.list, sort)}
    />
  );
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
