import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AppLayout } from '../components/layout/AppLayout';
import { RequireAuth } from '../features/auth/RequireAuth';
import NotFoundPage from './NotFoundPage';

// Kodesplitting per rute: forsiden laster ikke koden for søk og detaljside.
const LandingPage = lazy(() => import('../features/landing/LandingPage'));
const SearchPage = lazy(() => import('../features/search/SearchPage'));
const WinePage = lazy(() => import('../features/wine/WinePage'));
const MyPage = lazy(() => import('../features/my/MyPage'));
const MyListPage = lazy(() => import('../features/my/MyListPage'));
const MyReviewsPage = lazy(() => import('../features/my/MyReviewsPage'));
const AccountPage = lazy(() => import('../features/auth/AccountPage'));

/** BASE_URL kommer fra `base` i vite.config.ts (f.eks. «/project2/»). */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="sok" element={<SearchPage />} />
        <Route path="vin/:id" element={<WinePage />} />
        {/* The lists belong to a user, so the pages ask visitors to log in and send them back. */}
        <Route
          path="mine"
          element={
            <RequireAuth>
              <MyPage />
            </RequireAuth>
          }
        />
        {/* A fixed path wins over :list, so «dommer» is never read as a list. */}
        <Route
          path="mine/dommer"
          element={
            <RequireAuth>
              <MyReviewsPage />
            </RequireAuth>
          }
        />
        <Route
          path="mine/:list"
          element={
            <RequireAuth>
              <MyListPage />
            </RequireAuth>
          }
        />
        <Route path="konto" element={<AccountPage />} />
        <Route path="*" element={<NotFoundPage />} />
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
