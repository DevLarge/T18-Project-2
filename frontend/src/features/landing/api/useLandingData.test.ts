import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { mockLandingData } from './mockLanding';
import { useLandingData, type LandingFetcher } from './useLandingData';

describe('useLandingData', () => {
  it('starter i lastetilstand og gir data når kallet lykkes', async () => {
    const fetcher: LandingFetcher = vi.fn(() => Promise.resolve(mockLandingData));
    const { result } = renderHook(() => useLandingData(fetcher));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBe(mockLandingData);
    expect(result.current.error).toBeUndefined();
  });

  it('gir error når kallet feiler, og refetch prøver på nytt', async () => {
    const fetcher = vi
      .fn<LandingFetcher>()
      .mockRejectedValueOnce(new Error('Nettverksfeil'))
      .mockResolvedValueOnce(mockLandingData);
    const { result } = renderHook(() => useLandingData(fetcher));

    await waitFor(() => expect(result.current.error?.message).toBe('Nettverksfeil'));
    expect(result.current.data).toBeUndefined();

    act(() => result.current.refetch());
    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeUndefined();
    await waitFor(() => expect(result.current.data).toBe(mockLandingData));
    expect(result.current.error).toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('pakker inn feil som ikke er Error-objekter', async () => {
    const fetcher: LandingFetcher = () => Promise.reject('timeout');
    const { result } = renderHook(() => useLandingData(fetcher));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect(result.current.error?.message).toBe('timeout');
  });
});
