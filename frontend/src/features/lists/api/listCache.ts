import type { ApolloCache, Reference } from '@apollo/client';
import type { WineConnection } from '../../../lib/apollo';
import type { WineListName } from '../../../lib/wineLists';

/**
 * The list a cached `wines` field belongs to, from its key in the cache: wines:{"list":"TRIED"},
 * or wines:{"list":"TRIED","sort":"NAME"} for another order of the same list.
 */
function listOf(storeFieldName: string): string | null {
  return /"list":"([A-Z_]+)"/.exec(storeFieldName)?.[1] ?? null;
}

/**
 * Keeps the user's list pages in the cache in step with a change of one wine's lists, so a page
 * that shows them (such as «Min side» and the list pages) changes at once without a new request.
 *
 * Each order of a list is stored apart, and every order is changed:
 *
 * - A list the wine left: the wine is taken out, and the count goes down by one. Also from the
 *   top 4 when it is no longer a favourite.
 * - A list the wine joined: where the new wine belongs depends on the order, and needs a cursor
 *   only the API can make. The cached list is removed instead, so it is fetched again the next
 *   time it is shown.
 *
 * Runs in the mutation's `update`, also for the optimistic answer, so a failed change is undone
 * here too.
 */
export function updateListPages(
  cache: ApolloCache,
  {
    userId,
    wineId,
    before,
    after,
  }: { userId: string; wineId: string; before: WineListName[]; after: WineListName[] },
) {
  const left = before.filter((list) => !after.includes(list));
  const joined = after.filter((list) => !before.includes(list));
  if (left.length === 0 && joined.length === 0) return;

  const id = cache.identify({ __typename: 'User', id: userId });
  if (!id) return;

  cache.modify({
    id,
    fields: {
      wines(value, { storeFieldName, readField, DELETE }) {
        // The cache types a field as either a stored object or a reference to one. `wines` is
        // always stored in place on the user (WineConnection has no id), so it is the object.
        const existing = value as WineConnection;
        const list = listOf(storeFieldName) as WineListName | null;
        if (!list) return DELETE; // A key we cannot read: safest to fetch it again.
        if (joined.includes(list)) return DELETE;
        if (!left.includes(list)) return existing;

        const edges = existing.edges.filter((edge) => readField('id', edge.node) !== wineId);
        if (edges.length === existing.edges.length) return existing;
        return { ...existing, totalCount: existing.totalCount - 1, edges };
      },
      topFavourites(existing: readonly Reference[], { readField }) {
        if (!left.includes('FAVOURITE')) return existing;
        return existing.filter((wine) => readField('id', wine) !== wineId);
      },
    },
  });
}
