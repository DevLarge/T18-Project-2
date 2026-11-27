// Settings for login. Kept in one place so they are easy to find and change.

export const SESSION_COOKIE = 'kk_session';

/** How long a login lasts before the user must log in again. */
export const SESSION_DAYS = 30;

/**
 * The shared test user for graders. Its password is public (README), so it is never paused
 * after failed logins, and its sessions are short (see DEMO_SESSION_HOURS).
 */
export const DEMO_USERNAME = 'demo';

/** How long a demo login lasts, with the button or with the password. */
export const DEMO_SESSION_HOURS = 24;

/**
 * The most demo sessions kept at once. loginAsDemo needs no password and costs no hashing, so a
 * script could create many sessions a second. At each demo login the oldest demo sessions past
 * this number are removed, so the table cannot grow without limit. A cap on the mutation itself
 * would let a script use it up and lock the graders out, which is what the demo user must avoid.
 * Worst case, someone spamming logs out other demo users, who can press the button again.
 */
export const DEMO_MAX_SESSIONS = 1000;

/** Failed logins allowed per username before it is paused. The demo user is never paused. */
export const MAX_LOGIN_ATTEMPTS = 10;
export const LOGIN_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

/**
 * Secure cookies are only sent over HTTPS. The VM serves plain HTTP, so this is off unless
 * COOKIE_SECURE=true is set in backend/.env. Turn it on if the site moves to HTTPS.
 */
export const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';
