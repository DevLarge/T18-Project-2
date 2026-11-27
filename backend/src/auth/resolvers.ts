// Resolvers for users and login. They only depend on the auth context, so they can be
// tested without Express or a database (see auth-api.test.ts).
import type { AuthContext } from './auth-context';
import type { PublicUser } from './auth-service';
import type { CredentialsInput } from './credentials';

type AuthResolverContext = { auth: AuthContext };

export function toGraphQLUser(user: PublicUser) {
  return { id: String(user.id), username: user.username, createdAt: user.createdAt.toISOString() };
}

export const authResolvers = {
  Query: {
    async me(_parent: unknown, _args: unknown, { auth }: AuthResolverContext) {
      const user = await auth.currentUser();
      return user ? toGraphQLUser(user) : null;
    },
  },

  Mutation: {
    async register(
      _parent: unknown,
      { input }: { input: CredentialsInput },
      { auth }: AuthResolverContext,
    ) {
      return toGraphQLUser(await auth.register(input));
    },

    async login(
      _parent: unknown,
      { input }: { input: CredentialsInput },
      { auth }: AuthResolverContext,
    ) {
      return toGraphQLUser(await auth.login(input));
    },

    async loginAsDemo(_parent: unknown, _args: unknown, { auth }: AuthResolverContext) {
      return toGraphQLUser(await auth.loginAsDemo());
    },

    async logout(_parent: unknown, _args: unknown, { auth }: AuthResolverContext) {
      await auth.logout();
      return true;
    },
  },
};
