import { useEffect } from 'react';
import { useApolloClient } from '@apollo/client/react';
import { useAuth } from '../auth/useAuth';
import { importLegacyWishlist, readLegacyWishlist } from './legacyWishlist';

/**
 * One import at a time for the whole app. StrictMode runs effects twice in development, and two
 * imports at once would send every wine twice.
 */
let running: Promise<unknown> | null = null;

/**
 * Moves a «Vil prøve» list from before login (kept in this browser) to the user who logs in,
 * once. Also for a user who was already logged in when this version of the site came out.
 * Used once, in the layout around every page.
 */
export function useLegacyWishlistImport() {
  const { user } = useAuth();
  const client = useApolloClient();
  const userId = user?.id;

  useEffect(() => {
    if (!userId || running || readLegacyWishlist().length === 0) return;
    running = importLegacyWishlist(client, userId).finally(() => {
      running = null;
    });
  }, [client, userId]);
}
