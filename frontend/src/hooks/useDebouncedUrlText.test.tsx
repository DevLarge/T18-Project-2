import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router';
import { LocationProbe } from '../test/LocationProbe';
import {
  normalizeSearchText,
  SEARCH_DEBOUNCE_MS,
  useDebouncedUrlText,
  type UrlText,
} from './useDebouncedUrlText';

/*
 * React Router changes the URL in a transition, a moment after the hook asks for it. In a test,
 * act() makes that happen at once, so to test what happens when the user types on meanwhile, the
 * test holds the hook's writes back and lets them through itself. Nothing here depends on how
 * fast the machine is: the pause only ends when the test moves the fake clock.
 */
const held = vi.hoisted(() => ({ on: false, writes: [] as (() => void)[] }));

vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return {
    ...actual,
    useSearchParams: () => {
      const [params, setParams] = actual.useSearchParams();
      const heldSetParams: typeof setParams = (...args) => {
        if (held.on) held.writes.push(() => setParams(...args));
        else setParams(...args);
      };
      return [params, heldSetParams] as const;
    },
  };
});

const TEXT: UrlText = {
  read: (params) => normalizeSearchText(params.get('q') ?? ''),
  write: (params, text) => {
    const next = new URLSearchParams(params);
    const value = normalizeSearchText(text);
    if (value) next.set('q', value);
    else next.delete('q');
    return next;
  },
};

function Field() {
  const { text, setText } = useDebouncedUrlText(TEXT);
  const navigate = useNavigate();
  return (
    <>
      <label>
        Søk
        <input value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <button type="button" onClick={() => void navigate('/?q=merlot')}>
        Lenke til et annet søk
      </button>
    </>
  );
}

function renderField() {
  const user = userEvent.setup({ delay: null });
  render(
    <MemoryRouter initialEntries={['/']}>
      <Field />
      <LocationProbe />
    </MemoryRouter>,
  );
  return { user, field: screen.getByRole('textbox', { name: 'Søk' }) };
}

/** The user stops typing: the pause runs out. */
const pause = () => act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));
/** The URL change the hook asked for arrives, late. */
const arrive = () => act(() => held.writes.splice(0).forEach((write) => write()));
const location = () => screen.getByTestId('location');

describe('useDebouncedUrlText', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => {
    held.on = false;
    held.writes = [];
    vi.useRealTimers();
  });

  it('puts the text in the URL after the pause, not on every key', async () => {
    const { user, field } = renderField();

    await user.type(field, 'pinot');
    expect(location()).toHaveTextContent(/^\/$/);
    await pause();

    expect(location()).toHaveTextContent('/?q=pinot');
    expect(field).toHaveValue('pinot');
  });

  it('keeps what the user typed while its own URL change was on the way', async () => {
    const { user, field } = renderField();
    held.on = true;

    // A busy machine: the pause runs out after «p», and the user types on before the URL changes.
    await user.type(field, 'p');
    await pause();
    await user.type(field, 'i');
    await arrive();

    expect(field).toHaveValue('pi');
    await user.type(field, 'not');
    expect(field).toHaveValue('pinot');

    held.on = false;
    await pause();
    expect(location()).toHaveTextContent('/?q=pinot');
  });

  it('follows a change of the URL from outside, such as a link or the back button', async () => {
    const { user, field } = renderField();
    await user.type(field, 'pinot');
    await pause();

    await user.click(screen.getByRole('button', { name: 'Lenke til et annet søk' }));

    expect(field).toHaveValue('merlot');
  });

  it('keeps a trailing space while the user is on the way to the next word', async () => {
    const { user, field } = renderField();

    await user.type(field, 'pinot ');
    await pause();

    expect(location()).toHaveTextContent('/?q=pinot');
    expect(field).toHaveValue('pinot ');
  });
});
