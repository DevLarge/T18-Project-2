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
    "Average X-Wines rating (1-5), or null if nobody has rated the wine."
    communityRating: Float
    communityRatingCount: Int!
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
    }
`;