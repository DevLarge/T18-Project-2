import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useWishlist } from './useWishlist';

const STORAGE_KEY = 'kk:wishlist';

describe('useWishlist', () => {
  it('saves a wine in the browser and removes it again', () => {
    const { result } = renderHook(() => useWishlist('1'));
    expect(result.current.isSaved).toBe(false);

    act(() => result.current.toggle());
    expect(result.current.isSaved).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('["1"]');

    act(() => result.current.toggle());
    expect(result.current.isSaved).toBe(false);
  });

  it('treats broken data in storage as an empty list', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json');
    const { result } = renderHook(() => useWishlist('1'));
    expect(result.current.isSaved).toBe(false);
  });

  it('ignores stored data that is not a list of ids', () => {
    window.localStorage.setItem(STORAGE_KEY, '{"1":true}');
    const { result } = renderHook(() => useWishlist('1'));
    expect(result.current.isSaved).toBe(false);
  });

  it('notices changes from another tab', () => {
    const { result } = renderHook(() => useWishlist('1'));

    act(() => {
      window.localStorage.setItem(STORAGE_KEY, '["1"]');
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });

    expect(result.current.isSaved).toBe(true);
  });
});
