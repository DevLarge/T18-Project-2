import { Navigate, useLocation } from 'react-router';
import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';

/**
 * Pages that need a logged-in user. Sends the user to /konto with the page they
 * wanted, so they come back here after logging in.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Until we know who is logged in, showing the login page would be wrong.
  if (loading) {
    return (
      <div className="container">
        <p role="status">Laster …</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/konto" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
}