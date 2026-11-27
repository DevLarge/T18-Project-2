/**
 * The shared test user for graders, created with `npm run db:seed:demo` in backend/. The same
 * name as DEMO_USERNAME in backend/src/auth/config.ts. The password is only in the README: the
 * button on /konto logs in with `loginAsDemo`, which needs none.
 */
export const DEMO_USERNAME = 'demo';

export const isDemoUser = (username: string | undefined) => username === DEMO_USERNAME;
