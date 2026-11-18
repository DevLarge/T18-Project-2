// The real GraphQL API (graphql.ts) against the test database, for the *.db.test.ts files.
// Each test gets browsers that keep the session cookie, and wines of its own, far above the
// X-Wines ids, which are removed afterwards with everything that refers to them.
import { ApolloServer } from '@apollo/server';
import { createAuthContext } from '../auth/auth-context';
import { createAuthService } from '../auth/auth-service';
import type { CookieJar } from '../auth/cookies';
import { createPgUserStore } from '../auth/user-store';
import type { Context } from '../context';
import { pool } from '../db';
import { allResolvers, allTypeDefs } from '../graphql';
import { createLoaders } from '../loaders';

/** Cheap hashing parameters, so registering test users is fast. */
const FAST_SCRYPT = { N: 1024, r: 8, p: 1 };

export interface GraphQLResult {
    data?: Record<string, unknown> | null;
    errors?: readonly { message: string; extensions?: Record<string, unknown> }[];
}

/** The error code of the first error, for example 'UNAUTHENTICATED'. */
export const codeOf = (result: GraphQLResult) => result.errors?.[0]?.extensions?.code;

/** `firstId` keeps the wines of different test files apart when they run at the same time. */
export function createTestApi({ firstId }: { firstId: number }) {
    const service = createAuthService(createPgUserStore(pool), { scryptParams: FAST_SCRYPT });
    const server = new ApolloServer<Context>({ typeDefs: allTypeDefs, resolvers: allResolvers });
    const userIds: number[] = [];
    const wineIds: number[] = [];
    let nextWineId = firstId + Math.floor(Math.random() * 1_000_000);

    /** Wines of the test's own. Returns their ids as the API writes them. */
    async function createWines(count: number): Promise<string[]> {
        const ids = Array.from({ length: count }, () => nextWineId++);
        await pool.query(
            `INSERT INTO wine (id, name, type, search_text)
            SELECT id, 'Testvin ' || id, 'Red', 'testvin ' || id FROM unnest($1::integer[]) AS id`,
            [ids],
        );
        wineIds.push(...ids);
        return ids.map(String);
    }

    /** A browser that keeps the session cookie. With `as`, a new user is registered and logged in. */
    async function createBrowser(as?: string) {
        let cookie: string | undefined;
        let username: string | undefined;
        const jar: CookieJar = {
            setSession: (token) => (cookie = token),
            clearSession: () => (cookie = undefined),
        };

        if (as) {
            username = `t_${as}_${Math.random().toString(36).slice(2, 10)}`.slice(0, 30);
            const { user, session } = await service.register({ username, password: 'langt-nok-passord' });
            userIds.push(user.id);
            cookie = session.token;
        }

        async function request(query: string, variables?: Record<string, unknown>): Promise<GraphQLResult> {
            const response = await server.executeOperation(
                { query, variables },
                { contextValue: { loaders: createLoaders(), auth: createAuthContext(service, cookie, jar) } },
            );
            if (response.body.kind !== 'single') throw new Error('Expected a single result');
            return response.body.singleResult;
        }

        return { request, username };
    }

    /** Removes what the tests made, and closes the pool. Call it in afterAll. */
    async function close() {
        await pool.query('DELETE FROM wine WHERE id = ANY($1)', [wineIds]);
        await pool.query('DELETE FROM app_user WHERE id = ANY($1)', [userIds]);
        await pool.end();
    }

    return { createBrowser, createWines, close };
}
