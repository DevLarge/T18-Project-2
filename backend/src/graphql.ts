// The whole GraphQL API: every feature's types and resolvers. Apollo merges the lists.
// The server and the API tests both use this, so the tests run the same schema as the site.
import { authResolvers } from './auth/resolvers';
import { authTypeDefs } from './auth/schema';
import { listResolvers } from './lists/resolvers';
import { listTypeDefs } from './lists/schema';
import { resolvers } from './resolvers';
import { typeDefs } from './schema';

export const allTypeDefs = [typeDefs, authTypeDefs, listTypeDefs];
export const allResolvers = [resolvers, authResolvers, listResolvers];
