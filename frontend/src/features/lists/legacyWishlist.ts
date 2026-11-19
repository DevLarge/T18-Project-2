import type { ApolloClient } from '@apollo/client';
import { classifyError } from '../../lib/errors';
import { updateListPages } from './api/listCache';
import {
  SET_WINE_IN_LIST_MUTATION,
  type SetWineInListData,
  type SetWineInListVariables,
} from './api/listQueries';

/**
 * Before login, «Vil prøve» was kept in the browser under this key, oldest first. The list now
 * lives on the user, and this file moves an old list there once, after the first login.
 */
export const LEGACY_WISHLIST_KEY = 'kk:wishlist';

/** The wine ids in the old list, oldest first. Anything that is not a list of ids counts as empty. */
export function readLegacyWishlist(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LEGACY_WISHLIST_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && /^\d{1,9}$/.test(id))
      : [];
  } catch {
    // Broken JSON, or storage that is turned off (private mode in some browsers).
    return [];
  }
}

function forgetLegacyWishlist() {
  try {
    window.localStorage.removeItem(LEGACY_WISHLIST_KEY);
  } catch {
    // Storage that is turned off has nothing to forget.
  }
}

/** How an import went: how many wines were added, and whether the old list is gone. */
export interface ImportResult {
  imported: number;
  done: boolean;
}

/**
 * Puts the wines from the old list on the user's «Vil prøve», oldest first, so the newest ends up
 * at the top as before. A wine that no longer exists is skipped. The old list is only removed
 * when every wine has been handled; if the connection fails, the rest is tried after the next login.
 */
export async function importLegacyWishlist(
  client: ApolloClient,
  userId: string,
): Promise<ImportResult> {
  let imported = 0;
  for (const wineId of readLegacyWishlist()) {
    try {
      await client.mutate<SetWineInListData, SetWineInListVariables>({
        mutation: SET_WINE_IN_LIST_MUTATION,
        variables: { wineId, list: 'WANT_TO_TRY', inList: true },
        update(cache, { data }) {
          const after = data?.setWineInList.myLists;
          if (after) updateListPages(cache, { userId, wineId, before: [], after });
        },
      });
      imported += 1;
    } catch (error) {
      // BAD_USER_INPUT: the wine is no longer in the catalogue. Anything else is worth another try.
      if (classifyError(error) !== 'badInput') return { imported, done: false };
    }
  }
  forgetLegacyWishlist();
  return { imported, done: true };
}
