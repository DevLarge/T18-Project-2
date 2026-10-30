import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { renderWithRouter } from '../../test/render';
import { mockLandingData } from './api/mockLanding';
import { LandingView } from './LandingView';

const now = new Date('2026-10-30T12:00:00Z');

function renderLoaded(data = mockLandingData) {
  return renderWithRouter(<LandingView data={data} loading={false} error={undefined} now={now} />);
}

describe('LandingView – innhold', () => {
  it('forklarer tydelig hva siden er', () => {
    renderLoaded();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Finn vinen medstudentene dine faktisk liker',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Slik fungerer Kork & Krone' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Kork & Krone samler over 100 000 viner/)).toBeInTheDocument();
  });

  it('har ett h1 og seksjoner med h2', () => {
    renderLoaded();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of ['Utforsk etter type', 'Medstudentenes favoritter', 'Nylig dømt']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
  });

  it('har et stort søkefelt som sender til søkesiden', async () => {
    const { user } = renderLoaded();
    await user.type(
      screen.getByRole('searchbox', { name: 'Hva har du lyst til å smake?' }),
      'barolo{Enter}',
    );
    expect(screen.getByTestId('location')).toHaveTextContent('/sok?q=barolo');
  });

  it('søkeforslag er lenker med riktig filter i URL-en', () => {
    renderLoaded();
    const list = screen.getByRole('list', { name: 'Forslag til søk' });
    expect(within(list).getByRole('link', { name: 'Til pizza' })).toHaveAttribute(
      'href',
      '/sok?mat=Pizza',
    );
    expect(within(list).getByRole('link', { name: 'Italiensk rødvin' })).toHaveAttribute(
      'href',
      '/sok?type=rodvin&land=Italia',
    );
  });

  it('kategorier er lenker til søket med typefilter og antall', () => {
    renderLoaded();
    const region = screen.getByRole('region', { name: 'Utforsk etter type' });
    const red = within(region).getByRole('link', { name: /Rødviner/ });
    expect(red).toHaveAttribute('href', '/sok?type=rodvin');
    expect(red).toHaveTextContent(/54\s014 viner/);
  });

  it('skjuler kategorier uten viner', () => {
    renderLoaded({
      ...mockLandingData,
      categories: [
        { type: 'RED', count: 10 },
        { type: 'FORTIFIED', count: 0 },
      ],
    });
    const region = screen.getByRole('region', { name: 'Utforsk etter type' });
    expect(within(region).queryByRole('link', { name: /Sterkviner/ })).not.toBeInTheDocument();
  });

  it('viser seks favoritter som vinkort', () => {
    renderLoaded();
    const region = screen.getByRole('region', { name: 'Medstudentenes favoritter' });
    expect(within(region).getAllByRole('article')).toHaveLength(6);
    expect(within(region).getByRole('link', { name: 'Se hele topplisten' })).toHaveAttribute(
      'href',
      '/sok?sort=rating',
    );
  });

  it('viser nye dommer med terningkast, kommentar og tidspunkt', () => {
    renderLoaded();
    const region = screen.getByRole('region', { name: 'Nylig dømt' });
    const items = within(region).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    const first = items[0];
    expect(within(first).getByText('Terningkast 5 av 5')).toBeInTheDocument();
    expect(within(first).getByRole('link', { name: 'Chianti Classico Riserva' })).toHaveAttribute(
      'href',
      '/vin/111427',
    );
    expect(within(first).getByText(/Overraskende god til pizza/)).toBeInTheDocument();
  });

  it('viser nøkkeltall', () => {
    renderLoaded();
    expect(screen.getByText('viner å utforske')).toBeInTheDocument();
    expect(screen.getByText('dommer fra studenter')).toBeInTheDocument();
  });
});

describe('LandingView – tilstander', () => {
  it('viser lastetilstand i en live-region, men hero og søk med én gang', () => {
    renderWithRouter(<LandingView data={undefined} loading error={undefined} />);
    expect(screen.getByRole('status')).toHaveTextContent('Laster favoritter og nye dommer');
    expect(
      screen.getByRole('searchbox', { name: 'Hva har du lyst til å smake?' }),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('viser feilmelding med «Prøv igjen»', async () => {
    const refetch = vi.fn();
    const { user } = renderWithRouter(
      <LandingView
        data={undefined}
        loading={false}
        error={new Error('Nettverksfeil')}
        refetch={refetch}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke hentet favorittene');
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('har tomtilstander når det ikke finnes data ennå', () => {
    renderLoaded({ ...mockLandingData, topRated: [], recentReviews: [] });
    expect(screen.getByText('Ingen viner har fått nok dommer ennå.')).toBeInTheDocument();
    expect(screen.getByText('Ingen har gitt en dom ennå. Bli den første!')).toBeInTheDocument();
  });
});

describe('LandingView – tilgjengelighet', () => {
  it('har ingen axe-brudd med data', async () => {
    const { container } = renderLoaded();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('har ingen axe-brudd under lasting', async () => {
    const { container } = renderWithRouter(
      <LandingView data={undefined} loading error={undefined} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
