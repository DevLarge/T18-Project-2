import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusHeadingWhenReady, focusIfLost } from './focus';

describe('focusIfLost', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('flytter fokus når det fokuserte elementet er fjernet', () => {
    document.body.innerHTML = '<h1>Tittel</h1><button>Fjern</button>';
    const heading = document.querySelector('h1')!;
    const button = document.querySelector('button')!;
    button.focus();
    button.remove();

    focusIfLost(heading);

    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');
  });

  it('lar fokus være der brukeren er', () => {
    document.body.innerHTML = '<h1>Tittel</h1><input aria-label="Søk" />';
    const input = document.querySelector('input')!;
    input.focus();

    focusIfLost(document.querySelector('h1'));

    expect(input).toHaveFocus();
  });

  it('gir ikke tabindex til elementer som kan fokuseres fra før', () => {
    document.body.innerHTML = '<button>Lagre</button>';
    const button = document.querySelector('button')!;

    focusIfLost(button);

    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute('tabindex');
  });
});

describe('focusHeadingWhenReady', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('slutter å vente på overskriften når tiden er ute', async () => {
    vi.useFakeTimers();
    focusHeadingWhenReady(document.body, 1000);

    vi.advanceTimersByTime(1000);
    document.body.innerHTML = '<h1>Sen tittel</h1>';
    // MutationObserver reports in a microtask.
    await Promise.resolve();

    expect(document.body).toHaveFocus();
  });
});
