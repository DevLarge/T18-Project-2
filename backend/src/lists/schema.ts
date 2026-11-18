// GraphQL types for the wine lists. Extends User, Wine and Mutation.
export const listTypeDefs = `#graphql
    "The lists a user can put a wine on. All lists are public on the profile."
    enum WineList {
    FAVOURITE
    "«Vil prøve»"
    WANT_TO_TRY
    "«Har prøvd»"
    TRIED
    }

    extend type User {
    "The wines on one of the user's lists, newest first. Use pageInfo.endCursor as 'after' to load more."
    wines(list: WineList!, first: Int = 24, after: String): WineConnection!

    "Up to four of the user's favourites, in the order the user chose."
    topFavourites: [Wine!]!
    }

    extend type Wine {
    "The lists the logged-in user has put this wine on. Empty when logged out."
    myLists: [WineList!]!
    }

    extend type Mutation {
    """
    Puts the wine on the list (inList: true) or takes it off (false). Doing it twice changes
    nothing. Putting it on TRIED takes it off WANT_TO_TRY. Returns the wine, so myLists can be
    updated in the cache. Requires login (UNAUTHENTICATED). An unknown wine gives BAD_USER_INPUT.
    """
    setWineInList(wineId: ID!, list: WineList!, inList: Boolean!): Wine!

    """
    Replaces the top list among the favourites with these wines, in this order. An empty list
    clears it. At most four wines, each once, and all on the user's favourites; otherwise
    BAD_USER_INPUT, and the old top list is kept. Returns the user, so topFavourites can be
    updated in the cache. Requires login (UNAUTHENTICATED).
    """
    setTopFavourites(wineIds: [ID!]!): User!
    }
`;
