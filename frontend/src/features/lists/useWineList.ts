import { useRef, useState } from 'react';
import { useApolloClient, useFragment, useMutation } from '@apollo/client/react';
import { useLocation, useNavigate } from 'react-router';
import { classifyError, ERROR_DETAILS } from '../../lib/errors';
import { listsAfterChange, type WineListName } from '../../lib/wineLists';
import { useAuth } from '../auth/useAuth';
import {
  SET_WINE_IN_LIST_MUTATION,
  WINE_LISTS_FRAGMENT,
  type WineListsFragment,
} from './api/listQueries';

export interface WineListState {
  /** True when the logged-in user has the wine on the list. Always false when logged out. */
  isSaved: boolean;
  /** Puts the wine on the list or takes it off. Sends a visitor to /konto, and back afterwards. */
  toggle: () => void;
  /** A Norwegian message when the last change failed. The button has then gone back. */
  error: string | null;
}

/**
 * Whether a wine is on one of the user's lists, and a function to change it.
 *
 * The button changes at once: the answer is written to the cache before the API has replied
 * (optimisticResponse), with the same rules as the API, and Apollo puts it back if the request
 * fails. Every button for the same wine reads the same object in the cache, so a heart on the
 * landing page and on the wine page always agree.
 */
export function useWineList(wineId: string, list: WineListName): WineListState {
  const { user, loading: checkingLogin } = useAuth();
  const client = useApolloClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  // One change at a time: a second click while the first is on its way is ignored, so two
  // requests can never arrive in the wrong order and leave the list the wrong way round.
  const pending = useRef(false);
  const [setWineInList] = useMutation(SET_WINE_IN_LIST_MUTATION);

  const { data } = useFragment<WineListsFragment>({
    fragment: WINE_LISTS_FRAGMENT,
    from: { __typename: 'Wine', id: wineId },
  });
  // A wine fetched without `myLists` (or not yet fetched) is on no list as far as we know.
  const lists = (data?.myLists ?? []).filter((name): name is WineListName => Boolean(name));
  const isSaved = Boolean(user) && lists.includes(list);

  async function change() {
    // Until we know who is logged in, a click could go either way.
    if (checkingLogin || pending.current) return;
    if (!user) {
      await navigate('/konto', { state: { from: location.pathname + location.search } });
      return;
    }

    const inList = !isSaved;
    pending.current = true;
    setError(null);
    try {
      await setWineInList({
        variables: { wineId, list, inList },
        optimisticResponse: {
          setWineInList: {
            __typename: 'Wine',
            id: wineId,
            myLists: listsAfterChange(lists, list, inList),
          },
        },
      });
      // The pages that list the user's wines (and the top 4) no longer match. Removing them from
      // the cache makes a page that shows them fetch them again, and the others when next shown.
      const userId = client.cache.identify({ __typename: 'User', id: user.id });
      client.cache.evict({ id: userId, fieldName: 'wines' });
      client.cache.evict({ id: userId, fieldName: 'topFavourites' });
      client.cache.gc();
    } catch (failure) {
      setError(`Vi fikk ikke lagret endringen. ${ERROR_DETAILS[classifyError(failure)]}`);
    } finally {
      pending.current = false;
    }
  }

  return { isSaved, toggle: () => void change(), error };
}
