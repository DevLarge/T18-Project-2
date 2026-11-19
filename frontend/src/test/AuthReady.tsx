import { useAuth } from '../features/auth/useAuth';

/**
 * Shown once AuthProvider knows who is logged in. The list buttons ignore a click before that,
 * on purpose, so tests that click them wait for this first: `await screen.findByTestId('auth-ready')`.
 */
export function AuthReady() {
  const { loading } = useAuth();
  return loading ? null : <span data-testid="auth-ready" />;
}
