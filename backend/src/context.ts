// The GraphQL context: what every resolver gets as its third argument. Built once per request.
import type { Request, Response } from 'express';
import { createAuthContext, type AuthContext } from './auth/auth-context';
import type { AuthService } from './auth/auth-service';
import { COOKIE_SECURE, SESSION_COOKIE } from './auth/config';
import { createCookieJar, parseCookies } from './auth/cookies';
import { createLoaders, type Loaders } from './loaders';

export interface Context {
    loaders: Loaders;
    auth: AuthContext;
}

export function createContextFactory(authService: AuthService) {
    return async ({ req, res }: { req: Request; res: Response }): Promise<Context> => ({
        // Fresh loaders for every request, so batched data is never shared between requests or users.
        loaders: createLoaders(),
        auth: createAuthContext(
            authService,
            parseCookies(req.headers.cookie).get(SESSION_COOKIE),
            createCookieJar(res, COOKIE_SECURE),
        ),
    });
}
