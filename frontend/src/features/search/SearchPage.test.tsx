import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ServerError } from '@apollo/client/errors';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { LocationProbe } from '../../test/LocationProbe';
import { searchMock, type SentVariables } from '../../test/searchMocks';
import { SEARCH_WINES_QUERY } from './api/searchQuery';
import SearchPage from './SearchPage';
import { SEARCH_DEBOUNCE_MS } from './useSearchText';

const router: { navigate?: ReturnType<typeof useNavigate> } = {};
const navigate = (to: string | number) => router.navigate?.(to as string);

function NavigateProbe() {
  const navigateTo = useNavigate();
  useEffect(() => {
    router.navigate = navigateTo;
  }, [navigateTo]);
  return null;
}

function renderPage(
  mocks: MockLink.MockedResponse[],
  route = '/sok',
  userOptions: Parameters<typeof userEvent.setup>[0] = {},
) {
  const user = userEvent.setup(userOptions);
  const result = render(
    <MockedProvider mocks={mocks} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/', route]} initialIndex={1}>
        <Routes>
          <Route path="sok" element={<SearchPage />} />
          <Route path="*" element={<p>Annen side</p>} />
        </Routes>
        <LocationProbe />
        <NavigateProbe />
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const searchbox = () => screen.getByRole('searchbox', { name: 'Søk etter vin' });
const results = () => screen.findByRole('list', { name: 'Søkeresultater' });
const status = () => screen.getByRole('status');

describe('SearchPage – resultater', () => {
  it('viser alle viner når det ikke er søkt', async () => {
    renderPage([searchMock(() => 5).mock]);
    expect(within(await results()).getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 1, name: 'Utforsk viner' })).toBeInTheDocument();
    expect(status()).toHaveTextContent('Viser 2 av 5 viner');
    expect(document.title).toBe('Utforsk viner – Kork & Krone');
  });

  it('søker etter ordet i URL-en og viser det i feltet', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], '/sok?q=pinot');
    await results();
    expect(searchbox()).toHaveValue('pinot');
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ search: 'pinot' }));
    expect(status()).toHaveTextContent('Viser 1 av 1 vin for «pinot»');
    expect(document.title).toBe('Søk: pinot – Kork & Krone');
  });

  it('bruker filtre fra URL-en, slik at snarveiene på forsiden virker', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], '/sok?type=rodvin&land=IT');
    await results();
    expect(resolver).toHaveBeenCalledWith(
      expect.objectContaining({ filter: { types: ['Red'], countryCodes: ['IT'] } }),
    );
  });

  it('bruker vinnavnet som overskrift under h1', async () => {
    renderPage([searchMock(() => 1).mock]);
    await results();
    expect(screen.getByRole('heading', { level: 2, name: 'Vin 1' })).toBeInTheDocument();
  });

  it('ignorerer ugyldige verdier i URL-en', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], '/sok?type=ukjent&sort=hack');
    await results();
    expect(resolver).toHaveBeenCalledWith({ sort: 'TOP_RATED', first: 24 });
  });

  it('tåler spesialtegn i søket', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], `/sok?q=${encodeURIComponent('100% "rosé" <b>')}`);
    await results();
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ search: '100% "rosé" <b>' }));
    expect(status()).toHaveTextContent('for «100% "rosé" <b>»');
  });
});

describe('SearchPage – skriving i søkefeltet', () => {
  /*
   * The field waits SEARCH_DEBOUNCE_MS after the last key press. With real time, a busy machine
   * (for example during `npm run check`) can pause longer than that between two key presses,
   * which sent an extra search and made these tests fail now and then. Here the test decides
   * when the pause is over:
   * - fake timers, so the debounce only runs out when the test moves the clock;
   * - shouldAdvanceTime, so Testing Library and Apollo's mocks, which wait with setTimeout,
   *   still get their time;
   * - delay: null, so user-event types a whole word without a pause the clock could use.
   */
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  const renderTyping = (mocks: MockLink.MockedResponse[], route?: string) =>
    renderPage(mocks, route, { delay: null });

  /** The user stops typing: the debounce runs out and the URL is updated. */
  const pause = () => act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS));

  const currentUrl = () => screen.getByTestId('location');

  it('sender ett søk etter at brukeren har skrevet ferdig', async () => {
    const { mock, resolver } = searchMock(() => 1);
    const { user } = renderTyping([mock]);
    await results();
    resolver.mockClear();

    await user.type(searchbox(), 'pinot');
    await pause();

    expect(currentUrl()).toHaveTextContent('/sok?q=pinot');
    await waitFor(() => expect(resolver).toHaveBeenCalled());
    expect(resolver).toHaveBeenCalledOnce();
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ search: 'pinot' }));
  });

  it('søker med en gang ved Enter', async () => {
    const { mock } = searchMock(() => 1);
    const { user } = renderTyping([mock]);
    await results();

    await user.type(searchbox(), 'merlot{Enter}');

    expect(screen.getByTestId('location')).toHaveTextContent('/sok?q=merlot');
  });

  it('beholder mellomrommet mens brukeren skriver neste ord', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock], '/sok?q=pinot');
    await results();

    await user.type(searchbox(), ' ');
    await pause();
    await user.type(searchbox(), 'noir');

    expect(searchbox()).toHaveValue('pinot noir');
  });

  it('sender ikke et nytt søk for bare mellomrom', async () => {
    const { mock, resolver } = searchMock(() => 1);
    const { user } = renderTyping([mock]);
    await results();
    resolver.mockClear();

    await user.type(searchbox(), '   ');
    await pause();

    expect(resolver).not.toHaveBeenCalled();
    expect(currentUrl()).toHaveTextContent(/^\/sok$/);
  });

  it('viser alle viner igjen når feltet tømmes', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock], '/sok?q=pinot');
    await results();

    await user.clear(searchbox());
    await pause();

    expect(currentUrl()).toHaveTextContent(/^\/sok$/);
  });

  it('beholder filtrene når søket endres', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock], '/sok?type=rodvin');
    await results();

    await user.type(searchbox(), 'pinot');
    await pause();

    expect(currentUrl()).toHaveTextContent('/sok?q=pinot&type=rodvin');
  });

  it('fyller ikke historikken med et innslag per søk', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock]);
    await results();
    await user.type(searchbox(), 'pinot{Enter}');

    act(() => void navigate(-1));

    await screen.findByText('Annen side');
  });

  it('oppdaterer feltet når URL-en endres utenfra', async () => {
    renderTyping([searchMock(() => 1).mock], '/sok?q=pinot');
    await results();

    act(() => void navigate('/sok?q=merlot'));

    await waitFor(() => expect(searchbox()).toHaveValue('merlot'));
  });

  it('sender ikke søket etter at brukeren har forlatt siden', async () => {
    const { mock, resolver } = searchMock(() => 1);
    const { user } = renderTyping([mock]);
    await results();
    resolver.mockClear();

    await user.type(searchbox(), 'pinot');
    act(() => void navigate('/mine'));
    await pause();

    expect(currentUrl()).toHaveTextContent('/mine');
    expect(resolver).not.toHaveBeenCalled();
  });
});

describe('SearchPage – last inn flere', () => {
  const loadMore = () => screen.getByRole('button', { name: 'Last inn flere' });

  it('legger neste side til under de første vinene', async () => {
    const { user } = renderPage([searchMock(() => 3).mock]);
    await results();

    await user.click(loadMore());

    await waitFor(() => expect(status()).toHaveTextContent('Viser 3 av 3 viner'));
    expect(screen.getByRole('link', { name: 'Vin 1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vin 3' })).toBeInTheDocument();
  });

  it('flytter fokus til den første nye vinen', async () => {
    const { user } = renderPage([searchMock(() => 3).mock]);
    await results();

    await user.click(loadMore());

    await waitFor(() => expect(screen.getByRole('link', { name: 'Vin 3' })).toHaveFocus());
  });

  it('skjuler knappen når alle viner er vist', async () => {
    renderPage([searchMock(() => 2).mock]);
    await results();
    expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
  });

  it('beholder vinene og tilbyr nytt forsøk når lastingen feiler', async () => {
    const first = searchMock(() => 3).mock;
    const failing: MockLink.MockedResponse = {
      request: {
        query: SEARCH_WINES_QUERY,
        variables: (variables) => (variables as SentVariables).after !== undefined,
      },
      error: new Error('Nede'),
    };
    const { user } = renderPage([failing, first]);
    await results();

    await user.click(loadMore());

    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke hentet flere viner');
    expect(screen.getByRole('link', { name: 'Vin 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    await waitFor(() => expect(status()).toHaveTextContent('Viser 3 av 3 viner'));
  });
});

describe('SearchPage – tilstander', () => {
  it('viser lastetilstand i live-regionen', () => {
    renderPage([searchMock(() => 1).mock]);
    expect(status()).toHaveTextContent('Søker');
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('forklarer når søket ikke gir treff, og lenker til alle viner', async () => {
    renderPage([searchMock(() => 0).mock], '/sok?q=finnesikke');
    expect(await screen.findByText(/Ingen viner passer til/)).toHaveTextContent('«finnesikke»');
    expect(status()).toHaveTextContent('Ingen treff');
    expect(screen.getByRole('link', { name: 'Se alle viner' })).toHaveAttribute('href', '/sok');
  });

  it('viser en egen tekst når filtre uten søkeord ikke gir treff', async () => {
    renderPage([searchMock(() => 0).mock], '/sok?type=rodvin');
    expect(await screen.findByText('Ingen viner passer til valgene dine.')).toBeInTheDocument();
  });

  it('viser feilmelding og kan prøve igjen', async () => {
    const failing: MockLink.MockedResponse = {
      request: { query: SEARCH_WINES_QUERY, variables: () => true },
      error: new ServerError('Service Unavailable', {
        response: new Response('', { status: 503 }),
        bodyText: 'Service Unavailable',
      }),
    };
    const { user } = renderPage([failing, searchMock(() => 1).mock]);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Vi fikk ikke søkt akkurat nå');
    expect(alert).toHaveTextContent('Feilen er hos oss, ikke hos deg.');
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));

    expect(await results()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('har ingen axe-brudd med resultater', async () => {
    const { container } = renderPage([searchMock(() => 3).mock]);
    await results();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('har ingen axe-brudd uten treff', async () => {
    const { container } = renderPage([searchMock(() => 0).mock], '/sok?q=x');
    await screen.findByText(/Ingen viner passer til/);
    expect(await axe(container)).toHaveNoViolations();
  });
});
