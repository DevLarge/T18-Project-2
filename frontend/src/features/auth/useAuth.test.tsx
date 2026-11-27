import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthContext, type AuthContextValue } from './AuthContext';
import { useAuth, useAuthenticatedUser } from './useAuth';

/** AuthContext with nobody logged in. */
function LoggedOut({ children }: { children: ReactNode }) {
  const value = { user: null, loading: false } as AuthContextValue;
  return <AuthContext value={value}>{children}</AuthContext>;
}

describe('useAuth', () => {
  it('throws a clear error outside AuthProvider', () => {
    // React also logs the error it passes on.
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useAuth())).toThrow('useAuth must be used inside AuthProvider');

    log.mockRestore();
  });
});

describe('useAuthenticatedUser', () => {
  it('throws a clear error when nobody is logged in', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useAuthenticatedUser(), { wrapper: LoggedOut })).toThrow(
      'useAuthenticatedUser must be used inside RequireAuth',
    );

    log.mockRestore();
  });
});
