// Settings for login. Kept in one place so they are easy to find and change.

export const SESSION_COOKIE = 'kk_session';

/** How long a login lasts before the user must log in again. */
export const SESSION_DAYS = 30;

/** Failed logins allowed per username before it is paused. */
export const MAX_LOGIN_ATTEMPTS = 10;
export const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Secure cookies are only sent over HTTPS. The VM serves plain HTTP, so this is off unless
 * COOKIE_SECURE=true is set in backend/.env. Turn it on if the site moves to HTTPS.
 */
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
