import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useWishlistWines } from './api/useWishlistWines';
import { MyView } from './MyView';

/** Route component for `/mine`. Connects the data source to the presentation. */
export default function MyPage() {
  useDocumentTitle('Mine anmeldelser');
  const result = useWishlistWines();
  return <MyView {...result} />;
}
