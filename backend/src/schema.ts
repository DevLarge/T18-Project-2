// The GraphQL schema: what the frontend is allowed to ask for.
export const typeDefs = `#graphql
    "How the result list is sorted. Sorting is always done on the whole result in the database."
    enum WineSort {
    TOP_RATED
    MOST_RATED
    NAME_ASC
    NAME_DESC
    ABV_ASC
    ABV_DESC
    }

    "All filters are optional. Several values in one list mean OR, different filters mean AND."
    input WineFilter {
    types: [String!]
    countryCodes: [String!]
    grapes: [String!]
    harmonize: [String!]
    minRating: Float
    minAbv: Float
    maxAbv: Float
    }

    type Wine {
    id: ID!
    name: String!
    type: String!
    elaborate: String
    grapes: [String!]!
    harmonize: [String!]!
    abv: Float
    body: String
    acidity: String
    countryCode: String
    country: String
    regionName: String
    wineryName: String
    website: String
    vintages: [Int!]!
    "Average of all ratings (0.5-5), from X-Wines and from students, or null if nobody has rated the wine."
    communityRating: Float
    "Number of ratings, from X-Wines and from students."
    communityRatingCount: Int!
    "How many gave each score, from X-Wines and students together. Only scores someone has given, highest first."
    ratingDistribution: [RatingCount!]!
    "Average die roll from students on Kork & Krone."
    studentRating: StudentRating!
    "The newest student reviews of this wine."
    reviews(first: Int = 10): [Review!]!
    }

    type WineEdge {
    cursor: String!
    node: Wine!
    }

    type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
    }

    type WineConnection {
    "Number of wines that match the search and filters, across all pages."
    totalCount: Int!
    edges: [WineEdge!]!
    pageInfo: PageInfo!
    }

    type FilterOption {
    value: String!
    label: String!
    count: Int!
    }

    type FilterOptions {
    types: [FilterOption!]!
    countries: [FilterOption!]!
    "The most common grapes."
    grapes: [FilterOption!]!
    "The most common food pairings."
    harmonize: [FilterOption!]!
    }

    type RatingCount {
    rating: Float!
    count: Int!
    }

    type StudentRating {
    "Average stars (0.5-5), or null if no student has reviewed the wine."
    average: Float
    count: Int!
    }

    type Review {
    id: ID!
    "Stars 0.5 to 5 in half stars."
    rating: Float!
    comment: String
    "The author's username. Null for anonymous reviews written before login."
    author: String
    createdAt: String!
    updatedAt: String!
    wine: Wine!
    }

    type ReviewEdge {
    cursor: String!
    node: Review!
    }

    type ReviewConnection {
    "Number of reviews across all pages."
    totalCount: Int!
    edges: [ReviewEdge!]!
    pageInfo: PageInfo!
    }

    "The order of a user's reviews: by when each review was first given (an edit does not move it)."
    enum ReviewOrder {
    NEWEST
    OLDEST
    }

    # User is defined in auth/schema.ts. Reviews are public, so this works for any user.
    extend type User {
    """
    The user's reviews, by when they were given: newest first, or oldest first. 'search' keeps
    only the reviews where every word is in the wine's name or in the comment, ignoring case and
    accents; totalCount follows it. Use pageInfo.endCursor as 'after' to load more, with the same
    order and search.
    """
    reviews(first: Int = 10, after: String, order: ReviewOrder = NEWEST, search: String): ReviewConnection!
    }

    "The author is always the logged-in user, so it is not part of the input."
    input ReviewInput {
    wineId: ID!
    rating: Float!
    comment: String
    }

    type Query {
    "Search, filter and sort wines. Use pageInfo.endCursor as 'after' to load the next page."
    wines(
        search: String
        filter: WineFilter
        sort: WineSort = TOP_RATED
        first: Int = 24
        after: String
    ): WineConnection!

    wine(id: ID!): Wine

    "Values for the filter panel. The counts follow the search and the filters in the other groups."
    filterOptions(search: String, filter: WineFilter): FilterOptions!

    "The newest student reviews across all wines."
    recentReviews(first: Int = 5): [Review!]!

    "The logged-in user's review of a wine, so the form can show it again. Null when logged out."
    myReview(wineId: ID!): Review
    }

    type Mutation {
    """
    Adds a review, or updates the user's earlier review of the same wine. Also puts the wine on
    the user's TRIED list (and so takes it off WANT_TO_TRY). Requires login (UNAUTHENTICATED).
    """
    saveReview(input: ReviewInput!): Review!

    """
    Deletes the user's review of a wine. Returns false if there was none. The wine stays on the
    TRIED list. Requires login (UNAUTHENTICATED).
    """
    deleteReview(wineId: ID!): Boolean!
    }
`;
