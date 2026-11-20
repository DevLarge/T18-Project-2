import { pluralize } from '../../lib/format';
import type { WineListName } from '../../lib/wineLists';

/** What «Min side» and the list pages say about each list. */
export interface MyListInfo {
  list: WineListName;
  /** The path under /mine, in Norwegian like the other addresses on the site. */
  slug: string;
  title: string;
  /** The name of the list of cards, for screen readers. */
  label: string;
  /** Shown when the list is empty: how to add a wine to it. */
  empty: string;
  /** The text of the link from «Min side» to the whole list. «Se alle 1 …» reads oddly, so one has its own. */
  seeAll: (count: number) => string;
}

export const MY_LISTS: MyListInfo[] = [
  {
    list: 'FAVOURITE',
    slug: 'favoritter',
    title: 'Favoritter',
    label: 'Favorittene dine',
    empty: 'Du har ingen favoritter ennå. Trykk på hjertet på en vin for å legge den her.',
    seeAll: (count) =>
      count === 1 ? 'Se favoritten' : `Se alle ${pluralize(count, 'favoritt', 'favoritter')}`,
  },
  {
    list: 'WANT_TO_TRY',
    slug: 'vil-prove',
    title: 'Vil prøve',
    label: 'Viner du vil prøve',
    empty: 'Du har ikke lagret noen viner ennå. Trykk på bokmerket på en vin for å legge den her.',
    seeAll: (count) =>
      count === 1
        ? 'Se vinen du vil prøve'
        : `Se alle ${pluralize(count, 'vin', 'viner')} du vil prøve`,
  },
  {
    list: 'TRIED',
    slug: 'har-provd',
    title: 'Har prøvd',
    label: 'Viner du har prøvd',
    empty:
      'Du har ikke merket noen viner som prøvd ennå. Trykk «Har prøvd» på siden til en vin, eller gi vinen din dom.',
    seeAll: (count) =>
      count === 1
        ? 'Se vinen du har prøvd'
        : `Se alle ${pluralize(count, 'vin', 'viner')} du har prøvd`,
  },
];

/** The list with this path, or undefined for a path that is not a list. */
export function listBySlug(slug: string | undefined): MyListInfo | undefined {
  return MY_LISTS.find((info) => info.slug === slug);
}
