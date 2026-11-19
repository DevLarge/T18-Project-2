/**
 * Fokuserer sidens h1. Sidene lastes med React.lazy, så h1 finnes kanskje
 * ikke ennå – da venter vi på den med en MutationObserver (maks 5 s).
 * Returnerer en opprydningsfunksjon for useEffect.
 */
export function focusHeadingWhenReady(container: HTMLElement, timeoutMs = 5000): () => void {
  // Mens Suspense viser fallback, kan forrige sides h1 ligge skjult i DOM-en.
  // focus() på et skjult element virker ikke, så vi sjekker at fokus faktisk flyttet seg.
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
