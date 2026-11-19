import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useMyWineList } from '../lists/api/useMyWineList';
import { MyView } from './MyView';

/** Route component for `/mine`, behind RequireAuth. Connects the data source to the presentation. */
export default function MyPage() {
  useDocumentTitle('Mine anmeldelser');
  const wantToTry = useMyWineList('WANT_TO_TRY');
  return <MyView wantToTry={wantToTry} />;
}
