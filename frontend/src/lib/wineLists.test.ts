import { describe, expect, it } from 'vitest';
import { listsAfterChange } from './wineLists';

describe('listsAfterChange', () => {
  it('puts a wine on a list and takes it off again', () => {
    expect(listsAfterChange([], 'FAVOURITE', true)).toEqual(['FAVOURITE']);
    expect(listsAfterChange(['FAVOURITE'], 'FAVOURITE', false)).toEqual([]);
  });

  it('changes nothing when the wine is already where it should be', () => {
    expect(listsAfterChange(['FAVOURITE'], 'FAVOURITE', true)).toEqual(['FAVOURITE']);
    expect(listsAfterChange([], 'TRIED', false)).toEqual([]);
  });

  it('keeps the same order as the API, whatever the order of the changes', () => {
    expect(listsAfterChange(['TRIED'], 'FAVOURITE', true)).toEqual(['FAVOURITE', 'TRIED']);
  });

  it('takes the wine off «Vil prøve» when it goes on «Har prøvd», but not the other way', () => {
    expect(listsAfterChange(['FAVOURITE', 'WANT_TO_TRY'], 'TRIED', true)).toEqual([
      'FAVOURITE',
      'TRIED',
    ]);
    expect(listsAfterChange(['TRIED'], 'WANT_TO_TRY', true)).toEqual(['WANT_TO_TRY', 'TRIED']);
    expect(listsAfterChange(['WANT_TO_TRY', 'TRIED'], 'TRIED', false)).toEqual(['WANT_TO_TRY']);
  });
});
