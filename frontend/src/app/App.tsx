import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import PlaceholderPage from './PlaceholderPage';

// Kodesplitting per rute: forsiden laster ikke koden for søk og detaljside.
const LandingPage = lazy(() => import('../features/landing/LandingPage'));
const SearchPage = lazy(() => import('../features/search/SearchPage'));

/** BASE_URL kommer fra `base` i vite.config.ts (f.eks. «/project2/»). */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="sok" element={<SearchPage />} />
        <Route
          path="vin/:id"
          element={<PlaceholderPage title="Vin" text="Detaljsiden er under utvikling." />}
        />
        <Route
          path="mine"
          element={
            <PlaceholderPage title="Mine anmeldelser" text="Her kommer dommene og listene dine." />
          }
        />
        <Route
          path="*"
          element={
            <PlaceholderPage title="Fant ikke siden" text="Lenken kan være feil eller utdatert." />
          }
        />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <AppRoutes />
    </BrowserRouter>
  );
}
