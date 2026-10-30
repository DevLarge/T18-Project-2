import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useLandingData } from './api/useLandingData';
import { LandingView } from './LandingView';

/** Rute-komponent for `/`. Kobler datakilden til presentasjonen. */
export default function LandingPage() {
  useDocumentTitle();
  const result = useLandingData();
  return <LandingView {...result} />;
}
