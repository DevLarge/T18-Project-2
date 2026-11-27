import { afterEach, describe, expect, it, vi } from 'vitest';
import { SUGGESTION_SETS, pickSuggestionSet } from './suggestions';

/** A new visit starts a new session, but keeps localStorage. */
const newVisit = () => window.sessionStorage.clear();

describe('pickSuggestionSet', () => {
  afterEach(() => vi.restoreAllMocks());

  it('has five sets of five terms with unique labels', () => {
    expect(SUGGESTION_SETS).toHaveLength(5);
    const labels = SUGGESTION_SETS.flat().map((s) => s.label);
    expect(new Set(labels).size).toBe(25);
    for (const set of SUGGESTION_SETS) expect(set).toHaveLength(5);
  });

  it('shows the first set on the first visit', () => {
    expect(pickSuggestionSet()).toBe(SUGGESTION_SETS[0]);
  });

  it('keeps the same set for the whole visit', () => {
    const first = pickSuggestionSet();
    expect(pickSuggestionSet()).toBe(first);
    expect(pickSuggestionSet()).toBe(first);
  });

  it('shows the next set on each new visit, and starts again after the last', () => {
    const seen = [];
    for (let visit = 0; visit < 6; visit++) {
      newVisit();
      seen.push(pickSuggestionSet());
    }
    expect(seen).toEqual([...SUGGESTION_SETS, SUGGESTION_SETS[0]]);
  });

  it('ignores a stored value that is not a valid number', () => {
    window.localStorage.setItem('suggestionSetNext', 'tull');
    expect(pickSuggestionSet()).toBe(SUGGESTION_SETS[0]);
  });

  it('falls back to the first set when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(pickSuggestionSet()).toBe(SUGGESTION_SETS[0]);
  });
});
