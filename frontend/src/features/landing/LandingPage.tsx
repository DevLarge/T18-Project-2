import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useLandingData } from './api/useLandingData';
import { LandingView } from './LandingView';

/** Route component for `/`. Connects the data to the view. */
export default function LandingPage() {
  useDocumentTitle();
  const result = useLandingData();
  return <LandingView {...result} />;
}
