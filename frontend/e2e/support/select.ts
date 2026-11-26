import { test } from '@playwright/test';

/**
 * Skips the rest of a test that changes a native select with the arrow keys, where that does
 * not work. Chrome on a Mac desktop opens the select's menu on an arrow key instead of changing
 * the value. On Windows and Linux, and in the mobile emulation, the value changes at once.
 * Call it at the start of the test. Choose the value with `selectOption` in tests that should
 * run everywhere.
 */
export function skipWhereArrowKeysOpenSelect(isMobile: boolean) {
  test.skip(
    process.platform === 'darwin' && !isMobile,
    'On macOS, the arrow keys open a native select instead of changing its value',
  );
}
