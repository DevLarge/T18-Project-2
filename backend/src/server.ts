import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import express from 'express';
import { createAuthService } from './auth/auth-service';
import { authResolvers } from './auth/resolvers';
import { authTypeDefs } from './auth/schema';
import { createPgUserStore } from './auth/user-store';
import { createContextFactory, type Context } from './context';
import { pool } from './db';
import { resolvers } from './resolvers';
import { typeDefs } from './schema';

const PORT = Number(process.env.PORT ?? 3001);

async function main() {
    const app = express();
    // Each feature adds its own types and resolvers. Apollo merges the lists.
    const apollo = new ApolloServer<Context>({
        typeDefs: [typeDefs, authTypeDefs],
        resolvers: [resolvers, authResolvers],
    });
    const createContext = createContextFactory(createAuthService(createPgUserStore(pool)));
    await apollo.start();

    // Database check, same as before: shows that the backend can reach PostgreSQL.
    app.get('/', async (_req, res) => {
        try {
            const { rows } = await pool.query(
                'SELECT current_database() AS database, current_user AS username, now() AS time',
            );
            const info = rows[0];
            res.type('text').send(
                `Hello from PostgreSQL!\nDatabase: ${info.database}\nUser: ${info.username}\nServer time: ${info.time.toISOString()}\n`,
            );
        } catch (error) {
            console.error('Database query failed:', error instanceof Error ? error.message : error);
            res.status(503).type('text').send('Database unavailable\n');
        }
    });

    // The context reads the session cookie and gets fresh loaders for every request (see context.ts).
    // Apollo's CSRF protection is on by default: it rejects simple cross-site requests, and the
    // SameSite=Lax cookie is not sent with cross-site POSTs. Together they protect the login cookie.
    app.use('/graphql', express.json(), expressMiddleware(apollo, { context: createContext }));

    app.listen(PORT, () => {
        console.log(`Backend listening on http://localhost:${PORT}`);
        console.log(`GraphQL: http://localhost:${PORT}/graphql`);
    });
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});