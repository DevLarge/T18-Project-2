import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express5';
import express from 'express';
import { pool } from './db';
import { createLoaders, type Context } from './loaders';
import { resolvers } from './resolvers';
import { typeDefs } from './schema';

const PORT = Number(process.env.PORT ?? 3001);

async function main() {
    const app = express();
    const apollo = new ApolloServer<Context>({ typeDefs, resolvers });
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

    // Fresh loaders for every request, so batched data is never shared between requests.
    app.use(
        '/graphql',
        express.json(),
        expressMiddleware(apollo, { context: async () => ({ loaders: createLoaders() }) }),
    );

    app.listen(PORT, () => {
        console.log(`Backend listening on http://localhost:${PORT}`);
        console.log(`GraphQL: http://localhost:${PORT}/graphql`);
    });
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});