import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { gql } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { BACK_ONLINE_MS, ConnectionBanner } from './ConnectionBanner';

const GREETING_QUERY = gql`
  query Greeting($who: String!) {
    greeting(who: $who)
  }
`;

function Greeting({ who }: { who: string }) {
  const { data, error } = useQuery<{ greeting: string }>(GREETING_QUERY, { variables: { who } });
  if (error) return <p>Feil for {who}</p>;
  return <p>{data?.greeting ?? 'Laster'}</p>;
}

function greeting(who: string, answer: string | Error): MockLink.MockedResponse {
  return {
    request: { query: GREETING_QUERY, variables: { who } },
    ...(answer instanceof Error ? { error: answer } : { result: { data: { greeting: answer } } }),
  };
}

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

function renderBanner(mocks: MockLink.MockedResponse[] = [], children?: ReactNode) {
  return render(
    // MockedProvider renders a single child only.
    <MockedProvider mocks={mocks}>
      <>
        <ConnectionBanner />
        {children}
      </>
    </MockedProvider>,
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ConnectionBanner', () => {
  it('shows nothing while the connection is fine, but keeps the live region', () => {
    renderBanner();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('says when the connection is lost and when it comes back', () => {
    vi.useFakeTimers();
    renderBanner();

    setOnline(false);
    expect(screen.getByRole('status')).toHaveTextContent('Du er frakoblet.');

    setOnline(true);
    expect(screen.getByRole('status')).toHaveTextContent('Du er på nett igjen.');

    act(() => {
      vi.advanceTimersByTime(BACK_ONLINE_MS);
    });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('sends failed requests again when the connection comes back, and only those', async () => {
    // Each mock answers once, so a second request for «ok» would fail and show «Feil for ok».
    renderBanner(
      [
        greeting('failed', new TypeError('Failed to fetch')),
        greeting('failed', 'Hei igjen'),
        greeting('ok', 'Hei'),
      ],
      <>
        <Greeting who="failed" />
        <Greeting who="ok" />
      </>,
    );
    expect(await screen.findByText('Feil for failed')).toBeInTheDocument();
    expect(await screen.findByText('Hei')).toBeInTheDocument();

    setOnline(false);
    setOnline(true);

    expect(await screen.findByText('Hei igjen')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Hei')).toBeInTheDocument());
    expect(screen.queryByText('Feil for ok')).not.toBeInTheDocument();
  });
});
