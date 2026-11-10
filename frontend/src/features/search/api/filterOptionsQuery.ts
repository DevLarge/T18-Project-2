import { gql } from '@apollo/client';

/** The values in the filter panel, with counts that follow the search and the other filters. */
export const FILTER_OPTIONS_QUERY = gql`
  query FilterOptions($search: String, $filter: WineFilter) {
    filterOptions(search: $search, filter: $filter) {
      types {
        value
        label
        count
      }
      countries {
        value
        label
        count
      }
      grapes {
        value
        label
        count
      }
      harmonize {
        value
        label
        count
      }
    }
  }
`;
