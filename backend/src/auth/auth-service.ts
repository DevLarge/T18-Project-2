// Registration, login, logout and "who is this?". Knows nothing about HTTP or GraphQL fields:
// it gets a UserStore and returns users and session tokens.
import { LOGIN_ATTEMPT_WINDOW_MS, MAX_LOGIN_ATTEMPTS, SESSION_DAYS } from './config';
import { normalizeUsername, PASSWORD_MAX_LENGTH, validateCredentials, type CredentialsInput } from './credentials';
import { AuthErrorCode, authError } from './errors';
import { DEFAULT_SCRYPT_PARAMS, hashPassword, verifyPassword, type ScryptParams } from './password';
import { createAttemptLimiter, type AttemptLimiter } from './rate-limit';
import { createSessionToken, hashSessionToken, isSessionToken } from './session-token';
import type { UserRecord, UserStore } from './user-store';

/** A user without the password hash. This is all that leaves the auth module. */
export interface PublicUser {
    id: number;
    username: string;
    createdAt: Date;
}

export interface Session {
    token: string;
    expiresAt: Date;
}

export interface AuthResult {
    user: PublicUser;
    session: Session;
}

export interface AuthServiceOptions {
    sessionDays?: number;
    now?: () => Date;
    /** Tests use cheaper parameters so they run fast. */
    scryptParams?: ScryptParams;
    loginLimiter?: AttemptLimiter;
}

export type AuthService = ReturnType<typeof createAuthService>;

const DAY_MS = 24 * 60 * 60 * 1000;

const toPublicUser = ({ id, username, createdAt }: UserRecord): PublicUser => ({ id, username, createdAt });

export function createAuthService(store: UserStore, options: AuthServiceOptions = {}) {
    const {
        sessionDays = SESSION_DAYS,
        now = () => new Date(),
        scryptParams = DEFAULT_SCRYPT_PARAMS,
        loginLimiter = createAttemptLimiter({ maxAttempts: MAX_LOGIN_ATTEMPTS, windowMs: LOGIN_ATTEMPT_WINDOW_MS }),
    } = options;

    // Compared against when the username does not exist, so a wrong username takes as long
    // as a wrong password and the response time does not reveal which usernames exist.
    let dummyHash: Promise<string> | undefined;
    const getDummyHash = () => (dummyHash ??= hashPassword('not-a-real-password', scryptParams));

    async function startSession(userId: number): Promise<Session> {
        const token = createSessionToken();
        const expiresAt = new Date(now().getTime() + sessionDays * DAY_MS);
        await store.createSession(hashSessionToken(token), userId, expiresAt);
        return { token, expiresAt };
    }

    return {
        async register(input: CredentialsInput): Promise<AuthResult> {
            const { username, password } = validateCredentials(input);
            const user = await store.createUser(username, await hashPassword(password, scryptParams));
            if (!user) throw authError(AuthErrorCode.USERNAME_TAKEN, 'The username is taken.', { field: 'username' });
            return { user: toPublicUser(user), session: await startSession(user.id) };
        },

        async login(input: CredentialsInput): Promise<AuthResult> {
            const username = normalizeUsername(input.username);
            if (loginLimiter.isBlocked(username)) {
                throw authError(AuthErrorCode.TOO_MANY_ATTEMPTS, 'Too many failed logins. Try again later.');
            }

            // A password longer than any we accept can never match, so it is not hashed at all.
            const tooLong = input.password.length > PASSWORD_MAX_LENGTH;
            const user = tooLong ? null : await store.findUserByUsername(username);
            const matches = !tooLong && (await verifyPassword(input.password, user?.passwordHash ?? (await getDummyHash())));

            if (!user || !matches) {
                loginLimiter.recordFailure(username);
                // The same error for wrong username and wrong password.
                throw authError(AuthErrorCode.INVALID_CREDENTIALS, 'Wrong username or password.');
            }

            loginLimiter.reset(username);
            await store.deleteExpiredSessions(); // Cheap with the index, and keeps the table small.
            return { user: toPublicUser(user), session: await startSession(user.id) };
        },

        async logout(token: string | undefined): Promise<void> {
            if (isSessionToken(token)) await store.deleteSession(hashSessionToken(token));
        },

        async userForToken(token: string | undefined): Promise<PublicUser | null> {
            if (!isSessionToken(token)) return null;
            const user = await store.findUserBySession(hashSessionToken(token));
            return user ? toPublicUser(user) : null;
        },
    };
}
