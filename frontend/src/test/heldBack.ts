/**
 * A delay for a fake API answer the test never waits for. The request stays on its way for the
 * rest of the test, so the test can look at the page before the answer without depending on how
 * fast the computer is.
 */
export const HELD_BACK = 10_000;
