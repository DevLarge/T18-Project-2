import { gql } from '@apollo/client';
import type { ApiWine } from '../../../lib/mapWine';

export interface WishlistData {
  /** One wine per id, in the same order. A wine that no longer exists is null. */
  [key: `wine${number}`]: ApiWine | null;
}

/**
 * The API has no "wines by id" query, so we ask for each wine as its own field in
 * one request: wine0, wine1 and so on. One round trip, and the Apollo cache reuses
 * wines the user has already seen.
 */
export function wishlistQuery(ids: string[]) {
  // With an empty list the page asks for nothing, but the query still has to be valid GraphQL.
  if (ids.length === 0) {
    return gql`
      query Wishlist {
        __typename
      }
    `;
  }

  const fields = ids
    .map(
      (_, index) => `
      wine${index}: wine(id: $id${index}) {
        id
        name
        type
        grapes
        country
        countryCode
        wineryName
        communityRating
        communityRatingCount
        myLists
      }`,
    )
    .join('');

  const variables = ids.map((_, index) => `$id${index}: ID!`).join(', ');

  return gql`
    query Wishlist(${variables}) {
      ${fields}
    }
  `;
}

/** { id0: "123", id1: "456", ... } as the query expects them. */
export function wishlistVariables(ids: string[]): Record<string, string> {
  return Object.fromEntries(ids.map((id, index) => [`id${index}`, id]));
}
