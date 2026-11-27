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
import { AuthProvider } from '../auth/AuthProvider';
import { meMock } from '../../test/authMocks';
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
    // The wine cards have list buttons, which need to know who is logged in.
    <MockedProvider mocks={[...mocks, meMock()]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/', route]} initialIndex={1}>
        <AuthProvider>
          <Routes>
            <Route path="sok" element={<SearchPage />} />
            <Route path="*" element={<p>Annen side</p>} />
          </Routes>
          <LocationProbe />
          <NavigateProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const searchbox = () => screen.getByRole('searchbox', { name: 'Søk etter vin' });
const results = () => screen.findByRole('list', { name: 'Søkeresultater' });
const status = () => screen.getByRole('status');

describe('SearchPage – results', () => {
  it('shows all wines when there is no search', async () => {
    renderPage([searchMock(() => 5).mock]);
    expect(within(await results()).getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 1, name: 'Utforsk viner' })).toBeInTheDocument();
    expect(status()).toHaveTextContent('Viser 2 av 5 viner');
    expect(document.title).toBe('Utforsk viner – Kork & Krone');
  });

  it('searches for the word in the URL and shows it in the field', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], '/sok?q=pinot');
    await results();
    expect(searchbox()).toHaveValue('pinot');
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ search: 'pinot' }));
    expect(status()).toHaveTextContent('Viser 1 av 1 vin for «pinot»');
    expect(document.title).toBe('Søk: pinot – Kork & Krone');
  });

  it('uses filters from the URL, so the shortcuts on the landing page work', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], '/sok?type=rodvin&land=IT');
    await results();
    expect(resolver).toHaveBeenCalledWith(
      expect.objectContaining({ filter: { types: ['Red'], countryCodes: ['IT'] } }),
    );
  });

  it('uses the wine name as a heading below the h1', async () => {
    renderPage([searchMock(() => 1).mock]);
    await results();
    expect(screen.getByRole('heading', { level: 2, name: 'Vin 1' })).toBeInTheDocument();
  });

  it('ignores invalid values in the URL', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], '/sok?type=ukjent&sort=hack');
    await results();
    expect(resolver).toHaveBeenCalledWith({ sort: 'TOP_RATED', first: 24 });
  });

  it('handles special characters in the search', async () => {
    const { mock, resolver } = searchMock(() => 1);
    renderPage([mock], `/sok?q=${encodeURIComponent('100% "rosé" <b>')}`);
    await results();
    expect(resolver).toHaveBeenCalledWith(expect.objectContaining({ search: '100% "rosé" <b>' }));
    expect(status()).toHaveTextContent('for «100% "rosé" <b>»');
  });
});

describe('SearchPage – typing in the search field', () => {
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

  it('sends one search once the user has finished typing', async () => {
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

  it('keeps focus in the search field while the user types', async () => {
    const { user } = renderTyping([searchMock(() => 3).mock]);
    await results();

    await user.type(searchbox(), 'pinot');
    await pause();

    expect(currentUrl()).toHaveTextContent('/sok?q=pinot');
    expect(searchbox()).toHaveFocus();
  });

  it('searches at once on Enter', async () => {
    const { mock } = searchMock(() => 1);
    const { user } = renderTyping([mock]);
    await results();

    await user.type(searchbox(), 'merlot{Enter}');

    expect(screen.getByTestId('location')).toHaveTextContent('/sok?q=merlot');
  });

  it('keeps the space while the user types the next word', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock], '/sok?q=pinot');
    await results();

    await user.type(searchbox(), ' ');
    await pause();
    await user.type(searchbox(), 'noir');

    expect(searchbox()).toHaveValue('pinot noir');
  });

  it('sends no new search for spaces only', async () => {
    const { mock, resolver } = searchMock(() => 1);
    const { user } = renderTyping([mock]);
    await results();
    resolver.mockClear();

    await user.type(searchbox(), '   ');
    await pause();

    expect(resolver).not.toHaveBeenCalled();
    expect(currentUrl()).toHaveTextContent(/^\/sok$/);
  });

  it('shows all wines again when the field is cleared', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock], '/sok?q=pinot');
    await results();

    await user.clear(searchbox());
    await pause();

    expect(currentUrl()).toHaveTextContent(/^\/sok$/);
  });

  it('keeps the filters when the search changes', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock], '/sok?type=rodvin');
    await results();

    await user.type(searchbox(), 'pinot');
    await pause();

    expect(currentUrl()).toHaveTextContent('/sok?q=pinot&type=rodvin');
  });

  it('does not add a history entry per search', async () => {
    const { user } = renderTyping([searchMock(() => 1).mock]);
    await results();
    await user.type(searchbox(), 'pinot{Enter}');

    act(() => void navigate(-1));

    await screen.findByText('Annen side');
  });

  it('updates the field when the URL changes from outside', async () => {
    renderTyping([searchMock(() => 1).mock], '/sok?q=pinot');
    await results();

    act(() => void navigate('/sok?q=merlot'));

    await waitFor(() => expect(searchbox()).toHaveValue('merlot'));
  });

  it('does not send the search after the user has left the page', async () => {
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

describe('SearchPage – load more', () => {
  const loadMore = () => screen.getByRole('button', { name: 'Last inn flere' });

  it('adds the next page below the first wines', async () => {
    const { user } = renderPage([searchMock(() => 3).mock]);
    await results();

    await user.click(loadMore());

    await waitFor(() => expect(status()).toHaveTextContent('Viser 3 av 3 viner'));
    expect(screen.getByRole('link', { name: 'Vin 1' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vin 3' })).toBeInTheDocument();
  });

  it('moves focus to the first new wine', async () => {
    const { user } = renderPage([searchMock(() => 3).mock]);
    await results();

    await user.click(loadMore());

    await waitFor(() => expect(screen.getByRole('link', { name: 'Vin 3' })).toHaveFocus());
  });

  it('hides the button when all wines are shown', async () => {
    renderPage([searchMock(() => 2).mock]);
    await results();
    expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
  });

  it('keeps the wines and offers a retry when loading fails', async () => {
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

describe('SearchPage – states', () => {
  it('shows the loading state in the live region', () => {
    renderPage([searchMock(() => 1).mock]);
    expect(status()).toHaveTextContent('Søker');
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('explains when the search has no hits, and links to all wines', async () => {
    renderPage([searchMock(() => 0).mock], '/sok?q=finnesikke');
    expect(await screen.findByText(/Ingen viner passer til/)).toHaveTextContent('«finnesikke»');
    expect(status()).toHaveTextContent('Ingen treff');
    expect(screen.getByRole('link', { name: 'Se alle viner' })).toHaveAttribute('href', '/sok');
  });

  it('moves focus to the h1 when a no-hits link disappears after the click', async () => {
    const { user } = renderPage([searchMock(({ search }) => (search ? 0 : 3)).mock], '/sok?q=zzz');
    await user.click(await screen.findByRole('link', { name: 'Se alle viner' }));
    expect(await results()).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Utforsk viner' })).toHaveFocus();
  });

  it('shows its own text when filters without a search word have no hits', async () => {
    renderPage([searchMock(() => 0).mock], '/sok?type=rodvin');
    expect(await screen.findByText('Ingen viner passer til valgene dine.')).toBeInTheDocument();
  });

  it('shows an error and can try again', async () => {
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

  it('keeps the results and the sorting when the app renders the page again', async () => {
    const mocks = [searchMock(() => 3).mock, meMock()];
    const cache = createApolloCache();
    const page = () => (
      <MockedProvider mocks={mocks} cache={cache}>
        <MemoryRouter initialEntries={['/sok']}>
          <AuthProvider>
            <SearchPage />
            <LocationProbe />
          </AuthProvider>
        </MemoryRouter>
      </MockedProvider>
    );
    const user = userEvent.setup();
    const { rerender } = render(page());
    await results();

    rerender(page());
    expect(status()).toHaveTextContent('Viser 2 av 3 viner');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sorter etter' }), 'name');
    expect(screen.getByTestId('location')).toHaveTextContent('/sok?sort=name');
  });

  it('has no axe violations with results', async () => {
    const { container } = renderPage([searchMock(() => 3).mock]);
    await results();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no axe violations without hits', async () => {
    const { container } = renderPage([searchMock(() => 0).mock], '/sok?q=x');
    await screen.findByText(/Ingen viner passer til/);
    expect(await axe(container)).toHaveNoViolations();
  });
});
