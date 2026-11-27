import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { ApolloClient, ApolloLink } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { MockLink } from '@apollo/client/testing';
import type { ReactNode } from 'react';
import { createApolloCache } from '../../../lib/apollo';
import { useSimilarWines } from './useSimilarWines';

describe('useSimilarWines', () => {
  it('sends no search and gives no wines before the wine is known', () => {
    const sent = vi.fn();
    const recorder = new ApolloLink((operation, forward) => {
      sent();
      return forward(operation);
    });
    const client = new ApolloClient({
      link: ApolloLink.from([recorder, new MockLink([])]),
      cache: createApolloCache(),
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ApolloProvider client={client}>{children}</ApolloProvider>
    );

    const { result } = renderHook(() => useSimilarWines(null), { wrapper });

    expect(result.current).toEqual([]);
    expect(sent).not.toHaveBeenCalled();
  });
});
