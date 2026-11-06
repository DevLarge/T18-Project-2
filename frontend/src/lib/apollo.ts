import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

/** BASE_URL makes the endpoint /project2/graphql both on the VM and in development. */
export const apolloClient = new ApolloClient({
  link: new HttpLink({ uri: `${import.meta.env.BASE_URL}graphql` }),
  cache: new InMemoryCache(),
});
