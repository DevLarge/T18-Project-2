import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { useLocation } from 'react-router';
import { axe } from 'vitest-axe';
import { renderWithRouter } from '../../test/render';
import type { WineSummary } from '../../lib/types';
import { SET_WINE_IN_LIST_MUTATION } from '../../features/lists/api/listQueries';
import { AuthReady } from '../../test/AuthReady';
import { meMock, TEST_USER } from '../../test/authMocks';
import { WineCard } from './WineCard';

function StateProbe() {
  return <span data-testid="state">{JSON.stringify(useLocation().state)}</span>;
}

const wine: WineSummary = {
  id: '100062',
  name: 'Mosel Riesling Kabinett',
  winery: 'Weingut Eksempel',
  country: 'Tyskland',
  type: 'WHITE',
  grapes: ['Riesling'],
  community: { average: 3.94, count: 12345 },
  students: { average: 4.56, count: 23 },
};

/** The API's answer when the heart is clicked: the wine's lists afterwards. */
const favourite = (myLists: string[]) => ({
  request: {
    query: SET_WINE_IN_LIST_MUTATION,
    variables: { wineId: wine.id, list: 'FAVOURITE', inList: true },
  },
  result: { data: { setWineInList: { __typename: 'Wine', id: wine.id, myLists } } },
});

describe('WineCard', () => {
  it('lenker til vinens detaljside via navnet', () => {
    renderWithRouter(<WineCard wine={wine} />);
    const link = screen.getByRole('link', { name: 'Mosel Riesling Kabinett' });
    expect(link).toHaveAttribute('href', '/vin/100062');
    expect(
      screen.getByRole('heading', { level: 3, name: 'Mosel Riesling Kabinett' }),
    ).toBeInTheDocument();
  });

  it('husker hvor brukeren kom fra, så detaljsiden kan lenke tilbake', async () => {
    const { user } = renderWithRouter(
      <>
        <WineCard wine={wine} />
        <StateProbe />
      </>,
      { route: '/sok?q=riesling' },
    );
    await user.click(screen.getByRole('link', { name: 'Mosel Riesling Kabinett' }));
    expect(screen.getByTestId('state')).toHaveTextContent('{"from":"/sok?q=riesling"}');
  });

  it('viser vintype og vurderinger som tekst', () => {
    renderWithRouter(<WineCard wine={wine} />);
    const article = screen.getByRole('article');
    expect(within(article).getByText('Hvitvin · Tyskland')).toBeInTheDocument();
    expect(within(article).getByText('4,6 av 5 · 23 dommer')).toBeInTheDocument();
    expect(within(article).getByText(/3,9 av 5 · 12\s345 vurderinger/)).toBeInTheDocument();
  });

  it('viser en tydelig tekst når ingen studenter har vurdert', () => {
    renderWithRouter(<WineCard wine={{ ...wine, students: { average: null, count: 0 } }} />);
    expect(screen.getByText('Ingen dommer ennå')).toBeInTheDocument();
  });

  it('skjuler studentraden når vinen ikke har studentdata', () => {
    renderWithRouter(<WineCard wine={{ ...wine, students: null }} />);
    expect(screen.queryByText('Studenter')).not.toBeInTheDocument();
    expect(screen.getByText('Fellesskapet')).toBeInTheDocument();
  });

  it('har hjerte og bokmerke som toggle-knapper med vinnavnet i navnet', () => {
    renderWithRouter(<WineCard wine={wine} />);
    for (const name of ['Favoritt Mosel Riesling Kabinett', 'Vil prøve Mosel Riesling Kabinett']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('lagrer favoritten med en gang, og alle kort med samme vin viser det', async () => {
    const { user } = renderWithRouter(
      <>
        <WineCard wine={wine} />
        <WineCard wine={wine} />
        <AuthReady />
      </>,
      { mocks: [meMock(TEST_USER), favourite(['FAVOURITE'])] },
    );
    await screen.findByTestId('auth-ready');
    const [first, second] = screen.getAllByRole('button', { name: /^Favoritt/ });

    await user.click(first);

    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(second).toHaveAttribute('aria-pressed', 'true');
  });

  it('kan brukes med tastaturet: lenken, så hjertet og bokmerket', async () => {
    const { user } = renderWithRouter(
      <>
        <WineCard wine={wine} />
        <AuthReady />
      </>,
      { mocks: [meMock(TEST_USER), favourite(['FAVOURITE'])] },
    );
    await screen.findByTestId('auth-ready');

    await user.tab();
    expect(screen.getByRole('link', { name: 'Mosel Riesling Kabinett' })).toHaveFocus();
    await user.tab();
    const heart = screen.getByRole('button', { name: 'Favoritt Mosel Riesling Kabinett' });
    expect(heart).toHaveFocus();
    await user.keyboard(' ');
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Vil prøve Mosel Riesling Kabinett' })).toHaveFocus();
  });

  it('sender en besøkende til innlogging', async () => {
    const { user } = renderWithRouter(
      <>
        <WineCard wine={wine} />
        <AuthReady />
      </>,
      { route: '/sok?q=riesling' },
    );
    await screen.findByTestId('auth-ready');

    await user.click(screen.getByRole('button', { name: 'Vil prøve Mosel Riesling Kabinett' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/konto');
  });

  it('har ingen axe-brudd', async () => {
    const { container } = renderWithRouter(<WineCard wine={wine} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
