/**
 * Focuses the page's h1. Pages are loaded with React.lazy, so the h1 may not exist
 * yet; then we wait for it with a MutationObserver (at most 5 s).
 * Returns a cleanup function for useEffect.
 */
export function focusHeadingWhenReady(container: HTMLElement, timeoutMs = 5000): () => void {
  // While Suspense shows the fallback, the previous page's h1 can still be hidden in the DOM.
  // focus() on a hidden element does nothing, so we check that focus actually moved.
  const tryFocus = () =>
    Array.from(container.querySelectorAll<HTMLElement>('h1')).some((heading) => {
      heading.setAttribute('tabindex', '-1');
      heading.focus();
      return document.activeElement === heading;
    });
  if (tryFocus()) return () => {};

  const observer = new MutationObserver(() => {
    if (tryFocus()) stop();
  });
  const timer = window.setTimeout(() => stop(), timeoutMs);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timer);
  }
  observer.observe(container, { childList: true, subtree: true });
  return stop;
}

/** True when nothing has focus, which is what happens when the focused element is removed. */
export function isFocusLost(): boolean {
  const active = document.activeElement;
  return !active || active === document.body || !active.isConnected;
}

/**
 * Moves focus to `target` if the focused element has just been removed from the page,
 * for example a link that disappears when the user clicks it. Without this the focus
 * falls back to `<body>`, and screen reader and keyboard users lose their place.
 * Does nothing if the user is still focused on something that exists.
 */
export function focusIfLost(target: HTMLElement | null | undefined): void {
  if (!target || !isFocusLost()) return;
  if (
    !target.hasAttribute('tabindex') &&
    !target.matches('a[href], button, input, select, textarea')
  ) {
    target.setAttribute('tabindex', '-1');
  }
  target.focus();
}
