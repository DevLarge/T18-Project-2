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
    }
`;
