import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { landingFixture } from '../../test/landingFixture';
import { createApolloCache } from '../../lib/apollo';
import { meMock } from '../../test/authMocks';
import { renderWithRouter } from '../../test/render';
import { AuthProvider } from '../auth/AuthProvider';
import { LandingView } from './LandingView';

const now = new Date('2026-10-30T12:00:00Z');

function Providers({ children }: { children: ReactNode }) {
  return (
    <MockedProvider mocks={[meMock()]} cache={createApolloCache()}>
      <MemoryRouter>
        <AuthProvider>{children}</AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  );
}

function renderLoaded(data = landingFixture) {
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
    expect(screen.getByText(/Over 100 000 viner, vurdert av/)).toBeInTheDocument();
  });

  it('har ett h1 og seksjoner med h2', () => {
    renderLoaded();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of ['Utforsk etter type', 'Best vurdert', 'Nylig dømt']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
  });

  it('har et stort søkefelt som sender til søkesiden', async () => {
    const { user } = renderLoaded();
    await user.type(
      screen.getByRole('combobox', { name: 'Hva har du lyst til å smake?' }),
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
      '/sok?type=rodvin&land=IT',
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
      ...landingFixture,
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
    const region = screen.getByRole('region', { name: 'Best vurdert' });
    expect(within(region).getAllByRole('article')).toHaveLength(6);
    expect(within(region).getByRole('link', { name: 'Se hele topplisten' })).toHaveAttribute(
      'href',
      '/sok?sort=rating',
    );
  });

  it('viser nye dommer med stjerner, kommentar og tidspunkt', () => {
    renderLoaded();
    const region = screen.getByRole('region', { name: 'Nylig dømt' });
    const items = within(region).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    const first = items[0];
    expect(within(first).getByText('5 av 5 stjerner')).toBeInTheDocument();
    expect(within(first).getByRole('link', { name: 'Chianti Classico Riserva' })).toHaveAttribute(
      'href',
      '/vin/111427',
    );
    expect(within(first).getByText(/Overraskende god til pizza/)).toBeInTheDocument();
  });

  it('viser nøkkeltall', () => {
    renderLoaded();
    expect(screen.getByText('viner å utforske')).toBeInTheDocument();
    expect(screen.getByText('land representert')).toBeInTheDocument();
  });
});

describe('LandingView – tilstander', () => {
  it('viser lastetilstand i en live-region, men hero og søk med én gang', () => {
    renderWithRouter(<LandingView data={undefined} loading error={undefined} />);
    expect(screen.getByRole('status')).toHaveTextContent('Laster viner');
    expect(
      screen.getByRole('combobox', { name: 'Hva har du lyst til å smake?' }),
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
    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke hentet vinene');
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(refetch).toHaveBeenCalledOnce();
    // The static explanation still shows when the wines cannot load.
    expect(
      screen.getByRole('heading', { level: 2, name: 'Slik fungerer Kork & Krone' }),
    ).toBeInTheDocument();
  });

  it('viser «Slik fungerer» under kategoriene, med tre nummererte steg', () => {
    renderLoaded();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.indexOf('Slik fungerer Kork & Krone')).toBe(
      headings.indexOf('Utforsk etter type') + 1,
    );
    const steps = within(screen.getByRole('region', { name: 'Slik fungerer Kork & Krone' }))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(steps).toEqual(['1 Søk', '2 Sammenlign', '3 Gi din dom']);
  });

  it('har tomtilstand når det ikke finnes viner', () => {
    renderLoaded({ ...landingFixture, topRated: [] });
    expect(screen.getByText('Vi fant ingen viner å vise akkurat nå.')).toBeInTheDocument();
  });

  it('skjuler «Nylig dømt» når det ikke finnes dommer', () => {
    renderLoaded({ ...landingFixture, recentReviews: [] });
    expect(screen.queryByRole('region', { name: 'Nylig dømt' })).not.toBeInTheDocument();
  });

  it('viser ikke skjelett for «Nylig dømt» mens data lastes', () => {
    renderWithRouter(<LandingView data={undefined} loading error={undefined} />);
    expect(screen.queryByRole('region', { name: 'Nylig dømt' })).not.toBeInTheDocument();
  });
});

describe('LandingView – nye props', () => {
  it('oppdaterer innholdet når data, feil, «Prøv igjen» eller tidspunkt endres', async () => {
    const user = userEvent.setup();
    const first = vi.fn();
    const second = vi.fn();
    let props: Parameters<typeof LandingView>[0] = {
      data: landingFixture,
      loading: false,
      error: undefined,
      now,
    };
    const { rerender } = render(<LandingView {...props} />, { wrapper: Providers });
    const update = (changes: Partial<typeof props> = {}) => {
      props = { ...props, ...changes };
      rerender(<LandingView {...props} />);
    };
    const recent = () => screen.getByRole('region', { name: 'Nylig dømt' });

    update();
    const before = recent().textContent;
    update({ now: new Date('2026-12-30T12:00:00Z') });
    expect(recent().textContent).not.toBe(before);

    update({ data: { ...landingFixture, topRated: landingFixture.topRated.slice(0, 1) } });
    const favorites = screen.getByRole('region', { name: 'Best vurdert' });
    expect(within(favorites).getAllByRole('article')).toHaveLength(1);

    update({ loading: true });
    expect(screen.getByRole('status')).toHaveTextContent('Laster viner');

    // Without a way to retry, the error has no button.
    update({ loading: false, data: undefined, error: new Error('Nede') });
    update();
    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke hentet vinene');
    expect(screen.queryByRole('button', { name: 'Prøv igjen' })).not.toBeInTheDocument();

    update({ refetch: first });
    update({ refetch: second });
    update({ error: new TypeError('Failed to fetch') });
    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke kontakt med serveren');
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();

    update({ error: undefined, loading: true });
    update();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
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
