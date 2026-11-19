import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useMyProfile } from './api/useMyProfile';
import { MyView } from './MyView';

/** Route component for `/mine` («Min side»), behind RequireAuth. */
export default function MyPage() {
  useDocumentTitle('Min side');
  return <MyView {...useMyProfile()} />;
}
