// Resolvers for the wine lists. The user is always the one in the session, never an argument.
import { GraphQLError } from 'graphql';
import { AuthErrorCode, authError } from '../auth/errors';
import { toGraphQLUser } from '../auth/resolvers';
import { encodeIdCursor, toConnection } from '../connection';
import type { Context } from '../context';
import { isForeignKeyViolation } from '../db-errors';
import { withTransaction } from '../db';
import { toWine } from '../resolvers';
import { validateWineId } from '../review-input';
import {
    findListPage,
    findTopFavourites,
    setTopFavourites,
    setWineInList,
    TopFavouritesError,
    type WineList,
} from './wine-lists';

/** The most wines one page of a list can have. */
const MAX_PAGE_SIZE = 50;

const badInput = (message: string) => new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
const wineNotFound = () => badInput('Wine not found.');

export const listResolvers = {
    Mutation: {
        async setWineInList(
            _parent: unknown,
            args: { wineId: string; list: WineList; inList: boolean },
            { auth, loaders }: Context,
        ) {
            const user = await auth.requireUser();
            const wineId = validateWineId(args.wineId);
            try {
                await withTransaction((client) =>
                    setWineInList(client, { userId: user.id, wineId, list: args.list, inList: args.inList }),
                );
            } catch (error) {
                if (isForeignKeyViolation(error, 'user_wine_wine_id_fkey')) throw wineNotFound();
                // The account was deleted after the session was checked, in the same moment.
                if (isForeignKeyViolation(error, 'user_wine_user_id_fkey')) {
                    throw authError(AuthErrorCode.UNAUTHENTICATED, 'You must be logged in.');
                }
                throw error;
            }

            // The answer must show the lists after the change.
            loaders.myLists(user.id).clear(wineId);
            const row = await loaders.wines.load(wineId);
            if (!row) throw wineNotFound();
            return toWine(row);
        },

        async setTopFavourites(_parent: unknown, args: { wineIds: string[] }, { auth }: Context) {
            const user = await auth.requireUser();
            const wineIds = args.wineIds.map(validateWineId);
            try {
                await withTransaction((client) => setTopFavourites(client, { userId: user.id, wineIds }));
            } catch (error) {
                if (error instanceof TopFavouritesError) throw badInput(error.message);
                throw error;
            }
            return toGraphQLUser(user);
        },
    },

    // Lists are public, so this works for any user, also on other users' profiles later.
    User: {
        async wines(
            user: { id: string },
            args: { list: WineList; first?: number | null; after?: string | null },
        ) {
            const first = Math.min(Math.max(args.first ?? 24, 1), MAX_PAGE_SIZE);
            const { rows, totalCount } = await findListPage({
                userId: Number(user.id),
                list: args.list,
                first,
                after: args.after,
            });
            return toConnection({
                rows,
                first,
                totalCount,
                toNode: toWine,
                cursorFor: (row) => encodeIdCursor(row.entry_id),
            });
        },

        async topFavourites(user: { id: string }) {
            return (await findTopFavourites(Number(user.id))).map(toWine);
        },
    },

    Wine: {
        async myLists(wine: { id: string }, _args: unknown, { auth, loaders }: Context) {
            const user = await auth.currentUser();
            return user ? loaders.myLists(user.id).load(Number(wine.id)) : [];
        },
    },
};
