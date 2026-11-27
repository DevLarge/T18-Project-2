import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../lib/apollo';
import { ME_QUERY } from '../auth/api/authQueries';
import { AuthProvider } from '../auth/AuthProvider';
import { LocationProbe } from '../../test/LocationProbe';
import { WINE_REVIEWS_QUERY } from './api/reviewQueries';
import { WINE_QUERY } from './api/wineQuery';
import WinePage from './WinePage';
import { SEARCH_WINES_QUERY } from '../search/api/searchQuery';

const wine = {
  __typename: 'Wine',
  id: '100062',
  name: 'Origem Merlot',
  type: 'Red',
  grapes: ['Merlot', 'Tannat'],
  country: 'Brazil',
  countryCode: 'BR',
  regionName: 'Vale dos Vinhedos',
  wineryName: 'Casa Valduga',
  website: 'http://www.casavalduga.com.br',
  elaborate: 'Varietal/100%',
  harmonize: ['Beef', 'Pizza'],
  abv: 13,
  body: 'Full-bodied',
  acidity: 'Medium',
  vintages: [2020, 2005],
  communityRating: 4.12,
  communityRatingCount: 1234,
  myLists: [] as string[],
};

const found = (result = wine): MockLink.MockedResponse => ({
  request: { query: WINE_QUERY, variables: { id: '100062' } },
  result: { data: { wine: result } },
});
const missing: MockLink.MockedResponse = {
  request: { query: WINE_QUERY, variables: { id: '100062' } },
  result: { data: { wine: null } },
};
const failed: MockLink.MockedResponse = {
  request: { query: WINE_QUERY, variables: { id: '100062' } },
  error: new Error('Nede'),
};

/** The reviews section asks for its own data. These tests are about the rest of the page, so it gets no reviews. */
const noReviews = (): MockLink.MockedResponse => ({
  request: { query: WINE_REVIEWS_QUERY, variables: { id: '100062' } },
  result: {
    data: {
      wine: {
        __typename: 'Wine',
        id: '100062',
        studentRating: { __typename: 'StudentRating', average: null, count: 0 },
        ratingDistribution: [],
        reviews: [],
      },
      myReview: null,
    },
  },
});

/** Nobody is logged in. These tests are about the wine, not the review form. */
const visitor = (): MockLink.MockedResponse => ({
  request: { query: ME_QUERY },
  result: { data: { me: null } },
});

/** Kari is logged in. Comes before `visitor()` in the mocks, so it is the answer that is used. */
const loggedIn = (): MockLink.MockedResponse => ({
  request: { query: ME_QUERY },
  result: {
    data: {
      me: { __typename: 'User', id: '1', username: 'kari', createdAt: '2026-11-19T12:00:00Z' },
    },
  },
});

/** The similar wines section asks for its own data. These tests are about the rest of the page. */
const noSimilar = (): MockLink.MockedResponse => ({
  request: {
    query: SEARCH_WINES_QUERY,
    variables: { filter: { grapes: ['Merlot'] }, sort: 'TOP_RATED', first: 5 },
  },
  result: { data: { wines: { __typename: 'WineConnection', edges: [] } } },
});

function renderPage(
  mocks: MockLink.MockedResponse[],
  entry: string | { pathname: string; state: unknown } = '/vin/100062',
) {
  const user = userEvent.setup();
  const result = render(
    <MockedProvider
      mocks={[...mocks, noReviews(), noSimilar(), visitor()]}
      cache={createApolloCache()}
    >
      <MemoryRouter initialEntries={[entry]}>
        {/* The reviews section shows the form or a login link, so it needs to know who is logged in. */}
        <AuthProvider>
          <Routes>
            <Route path="vin/:id" element={<WinePage />} />
            <Route path="*" element={<p>Annen side</p>} />
          </Routes>
          <LocationProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

const heading = () => screen.findByRole('heading', { level: 1, name: 'Origem Merlot' });

describe('WinePage – innhold', () => {
  it('viser navn, produsent og sidetittel', async () => {
    renderPage([found()]);
    await heading();
    expect(screen.getByText('Casa Valduga')).toBeInTheDocument();
    expect(document.title).toBe('Origem Merlot – Kork & Krone');
  });

  it('viser type og opprinnelse på norsk', async () => {
    renderPage([found()]);
    await heading();
    expect(screen.getByText('Rødvin · Brasil, Vale dos Vinhedos')).toBeInTheDocument();
  });

  it('viser vurderingen som tekst', async () => {
    renderPage([found()]);
    await heading();
    expect(screen.getByText('4,1')).toBeInTheDocument();
    expect(screen.getByText(/av 5 · 1\s234 vurderinger/)).toBeInTheDocument();
  });

  it('forklarer når vinen ikke har vurderinger', async () => {
    renderPage([found({ ...wine, communityRating: null as never, communityRatingCount: 0 })]);
    await heading();
    expect(screen.getByText('Ingen vurderinger ennå')).toBeInTheDocument();
  });

  it('viser fakta som begrepsliste', async () => {
    renderPage([found()]);
    await heading();
    const facts = screen.getByRole('region', { name: 'Fakta om vinen' });
    for (const [term, value] of [
      ['Alkohol', '13 %'],
      ['Fylde', 'Fyldig'],
      ['Syre', 'Middels'],
      ['Stil', 'Én drue'],
      ['Årganger', '2005–2020'],
    ]) {
      const row = within(facts).getByText(term).parentElement as HTMLElement;
      expect(row).toHaveTextContent(value);
    }
  });

  it('skjuler fakta som mangler', async () => {
    renderPage([found({ ...wine, abv: null as never, body: null as never, vintages: [] })]);
    await heading();
    expect(screen.queryByText('Alkohol')).not.toBeInTheDocument();
    expect(screen.queryByText('Fylde')).not.toBeInTheDocument();
    expect(screen.queryByText('Årganger')).not.toBeInTheDocument();
  });

  it('lenker druer til søket', async () => {
    renderPage([found()]);
    await heading();
    expect(screen.getByRole('link', { name: 'Tannat' })).toHaveAttribute(
      'href',
      '/sok?drue=Tannat',
    );
  });

  it('lenker mat til søket med verdien API-et forstår', async () => {
    renderPage([found()]);
    await heading();
    const food = screen.getByRole('region', { name: 'Passer til' });
    expect(within(food).getByRole('link', { name: 'Storfe' })).toHaveAttribute(
      'href',
      '/sok?mat=Beef',
    );
  });

  it('skjuler «Passer til» uten matforslag', async () => {
    renderPage([found({ ...wine, harmonize: [] })]);
    await heading();
    expect(screen.queryByRole('region', { name: 'Passer til' })).not.toBeInTheDocument();
  });

  it('viser stilen, og utelater alle fakta vinen mangler', async () => {
    renderPage([
      found({
        ...wine,
        elaborate: 'Assemblage/Bordeaux Red Blend',
        grapes: [],
        abv: null as never,
        body: null as never,
        acidity: null as never,
        vintages: [],
        website: null as never,
        regionName: null as never,
      }),
    ]);
    await heading();

    expect(screen.getByText('Rødvin · Brasil')).toBeInTheDocument();
    const facts = screen.getByRole('region', { name: 'Fakta om vinen' });
    const terms = within(facts)
      .queryAllByRole('term')
      .map((term) => term.textContent);
    expect(terms).toEqual(['Stil']);
    expect(screen.queryByRole('link', { name: /Nettsiden til/ })).not.toBeInTheDocument();
  });

  it('lenker til produsentens nettside', async () => {
    renderPage([found()]);
    await heading();
    expect(screen.getByRole('link', { name: 'Nettsiden til Casa Valduga' })).toHaveAttribute(
      'href',
      'http://www.casavalduga.com.br',
    );
  });

  it('viser ikke en usikker lenke fra datasettet', async () => {
    renderPage([found({ ...wine, website: 'javascript:alert(1)' })]);
    await heading();
    expect(screen.queryByRole('link', { name: /Nettsiden til/ })).not.toBeInTheDocument();
  });

  it('har knappene for listene, og sender en besøkende til innlogging', async () => {
    const { user } = renderPage([found()]);
    await heading();
    expect(screen.getByRole('group', { name: 'Lagre vinen i listene dine' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Vil prøve' }));

    expect(await screen.findByText('Annen side')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/konto');
  });

  it('viser listene vinen står på for en innlogget bruker', async () => {
    renderPage([loggedIn(), found({ ...wine, myLists: ['FAVOURITE'] })]);
    await heading();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Favoritt' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(screen.getByRole('button', { name: 'Vil prøve' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});

describe('WinePage – tilbakelenke', () => {
  it('går tilbake til søket brukeren kom fra', async () => {
    renderPage([found()], { pathname: '/vin/100062', state: { from: '/sok?q=merlot' } });
    await heading();
    expect(screen.getByRole('link', { name: 'Tilbake til søket' })).toHaveAttribute(
      'href',
      '/sok?q=merlot',
    );
  });

  it('går tilbake til forsiden når brukeren kom derfra', async () => {
    renderPage([found()], { pathname: '/vin/100062', state: { from: '/' } });
    await heading();
    expect(screen.getByRole('link', { name: 'Tilbake til forsiden' })).toHaveAttribute('href', '/');
  });

  it.each([
    ['/mine', 'Tilbake til Min side'],
    ['/mine/favoritter', 'Tilbake til listen'],
    ['/mine/dommer?sortering=eldste', 'Tilbake til Mine dommer'],
    ['/mine/dommer?q=r%C3%B8d+lam&sortering=eldste', 'Tilbake til Mine dommer'],
  ])('går tilbake til %s', async (from, label) => {
    renderPage([found()], { pathname: '/vin/100062', state: { from } });
    await heading();
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', from);
  });

  it('lenker til alle viner ved direkte besøk', async () => {
    renderPage([found()]);
    await heading();
    expect(screen.getByRole('link', { name: 'Utforsk alle viner' })).toHaveAttribute(
      'href',
      '/sok',
    );
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    42,
    '/mine/../konto',
    '/mine/x?a=<b>',
    '/mine/dommer?q=//evil.example',
    '/mine/dommer?q=javascript:alert(1)',
  ])('ignorerer ugyldig tilstand: %s', async (from) => {
    renderPage([found()], { pathname: '/vin/100062', state: { from } });
    await heading();
    expect(screen.getByRole('link', { name: 'Utforsk alle viner' })).toHaveAttribute(
      'href',
      '/sok',
    );
  });
});

describe('WinePage – tilstander', () => {
  it('viser lastetilstand', () => {
    renderPage([found()]);
    expect(screen.getByRole('status')).toHaveTextContent('Laster vin');
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('forklarer når vinen ikke finnes', async () => {
    renderPage([missing]);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fant ikke vinen' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Utforsk alle viner' })).toBeInTheDocument();
    expect(document.title).toBe('Fant ikke vinen – Kork & Krone');
  });

  it.each(['abc', '12.5', '-1', '0x10', '99999999999'])(
    'viser «Fant ikke vinen» uten å spørre API-et for id-en %s',
    async (id) => {
      renderPage([], `/vin/${id}`);
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Fant ikke vinen' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('viser feilmelding med h1 og kan prøve igjen', async () => {
    const { user } = renderPage([failed, found()]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke hentet vinen');
    expect(screen.getByRole('heading', { level: 1, name: 'Vin' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));

    expect(await heading()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('har ingen axe-brudd', async () => {
    const { container } = renderPage([found()]);
    await heading();
    expect(await axe(container)).toHaveNoViolations();
  });
});
