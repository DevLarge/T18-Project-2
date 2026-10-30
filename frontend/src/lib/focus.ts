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
