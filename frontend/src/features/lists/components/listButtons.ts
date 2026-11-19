import type { ComponentType } from 'react';
import { BookmarkIcon } from '../../../components/ui/BookmarkIcon';
import { CheckIcon } from '../../../components/ui/CheckIcon';
import { HeartIcon } from '../../../components/ui/HeartIcon';
import type { WineListName } from '../../../lib/wineLists';

/**
 * The text and icon of each list, the same everywhere in the app. In its own file, because a
 * component file that also exports constants breaks fast refresh (react-refresh/only-export-components).
 */
export const LIST_BUTTONS: Record<WineListName, { label: string; Icon: ComponentType }> = {
  FAVOURITE: { label: 'Favoritt', Icon: HeartIcon },
  WANT_TO_TRY: { label: 'Vil prøve', Icon: BookmarkIcon },
  TRIED: { label: 'Har prøvd', Icon: CheckIcon },
};
