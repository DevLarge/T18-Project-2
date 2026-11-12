// The auth part of the GraphQL context: one per request. Resolvers use this instead of reading
// cookies themselves, and features that need a logged-in user call requireUser().
import type { AuthResult, AuthService, PublicUser } from './auth-service';
import type { CookieJar } from './cookies';
import type { CredentialsInput } from './credentials';
import { AuthErrorCode, authError } from './errors';

export interface AuthContext {
    /** The logged-in user, or null. Looked up at most once per request, and only if a resolver asks. */
    currentUser(): Promise<PublicUser | null>;
    /** The logged-in user, or an UNAUTHENTICATED error. Use this in resolvers for favourites, reviews and so on. */
    requireUser(): Promise<PublicUser>;
    register(input: CredentialsInput): Promise<PublicUser>;
    login(input: CredentialsInput): Promise<PublicUser>;
    logout(): Promise<void>;
}

export function createAuthContext(service: AuthService, token: string | undefined, cookies: CookieJar): AuthContext {
    let current: Promise<PublicUser | null> | undefined;

    const currentUser = () => (current ??= service.userForToken(token));

    async function signIn(start: () => Promise<AuthResult>): Promise<PublicUser> {
        const { user, session } = await start();
        // A new login replaces the old session in this browser, so an old token stops working.
        await service.logout(token);
        cookies.setSession(session.token, session.expiresAt);
        current = Promise.resolve(user);
        return user;
    }

    return {
        currentUser,

        async requireUser() {
            const user = await currentUser();
            if (!user) throw authError(AuthErrorCode.UNAUTHENTICATED, 'You must be logged in.');
            return user;
        },

        register: (input) => signIn(() => service.register(input)),
        login: (input) => signIn(() => service.login(input)),

        async logout() {
            await service.logout(token);
            cookies.clearSession();
            current = Promise.resolve(null);
        },
    };
}
