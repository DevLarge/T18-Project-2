import { useSearchParams } from 'react-router';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { parseSearchParams } from '../../lib/searchParams';

/*
 * PLASSHOLDER – eies av den som lager søkesiden.
 * Finnes bare så søket på forsiden har et sted å lande.
 * Les alltid tilstanden med parseSearchParams (samme parametere som forsiden lager).
 */
export default function SearchPage() {
  const [params] = useSearchParams();
  const state = parseSearchParams(params);
  useDocumentTitle(state.q ? `Søk: ${state.q}` : 'Utforsk viner');

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
      <h1>{state.q ? `Søk etter «${state.q}»` : 'Utforsk viner'}</h1>
      <p style={{ marginTop: 'var(--space-3)' }}>Søkesiden er under utvikling.</p>
      <pre style={{ marginTop: 'var(--space-4)' }}>{JSON.stringify(state, null, 2)}</pre>
    </div>
  );
}
