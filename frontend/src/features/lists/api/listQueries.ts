import { gql } from '@apollo/client';
import type { WineListName } from '../../../lib/wineLists';

/**
 * The lists of one wine, read straight from the cache. The queries for wine cards and the wine
 * page ask for `myLists` together with the wine, so a page of 24 wines needs no extra request.
 */
export const WINE_LISTS_FRAGMENT = gql`
  fragment WineLists on Wine {
    id
    myLists
  }
`;

export interface WineListsFragment {
  id: string;
  myLists: WineListName[];
}

/** Returns the wine with its new lists, so every button for it in the cache updates. */
export const SET_WINE_IN_LIST_MUTATION = gql`
  mutation SetWineInList($wineId: ID!, $list: WineList!, $inList: Boolean!) {
    setWineInList(wineId: $wineId, list: $list, inList: $inList) {
      id
      myLists
    }
  }
`;

export interface SetWineInListData {
  setWineInList: { __typename: 'Wine'; id: string; myLists: WineListName[] };
}

export interface SetWineInListVariables {
  wineId: string;
  list: WineListName;
  inList: boolean;
}
