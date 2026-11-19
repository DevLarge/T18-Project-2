import { useEffect, useRef, useState, type RefObject } from 'react';
import { focusIfLost } from '../../lib/focus';
import { pluralize } from '../../lib/format';

/**
 * When a wine is taken off a list on the page, its card disappears, and with it the button the
 * user pressed. Returns the text for a live region that says so, and moves focus to `heading`,
 * so keyboard and screen reader users are not left at the top of the page.
 *
 * `count` is the number of wines on the list, or undefined while it is loading.
 */
export function useRemovalMessage(
  count: number | undefined,
  heading: RefObject<HTMLElement | null>,
): string {
  const [previous, setPrevious] = useState(count);
  const [message, setMessage] = useState('');

  if (count !== previous) {
    setPrevious(count);
    const removed = count !== undefined && previous !== undefined && count < previous;
    setMessage(
      removed
        ? `Fjernet fra listen. ${count === 0 ? 'Listen er tom.' : `${pluralize(count, 'vin', 'viner')} igjen.`}`
        : '',
    );
  }

  const before = useRef(count);
  useEffect(() => {
    const last = before.current;
    before.current = count;
    if (count !== undefined && last !== undefined && count < last) focusIfLost(heading.current);
  }, [count, heading]);

  return message;
}
