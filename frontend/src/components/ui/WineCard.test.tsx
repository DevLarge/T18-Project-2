import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { useLocation } from 'react-router';
import { axe } from 'vitest-axe';
import { renderWithRouter } from '../../test/render';
import type { WineSummary } from '../../lib/types';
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

  it('«Vil prøve» er en toggle-knapp med vinnavnet i navnet', async () => {
    const { user } = renderWithRouter(<WineCard wine={wine} />);
    const button = screen.getByRole('button', { name: 'Vil prøve Mosel Riesling Kabinett' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('husker «Vil prøve» på tvers av kort med samme vin', async () => {
    const { user } = renderWithRouter(
      <>
        <WineCard wine={wine} />
        <WineCard wine={wine} />
      </>,
    );
    const [first, second] = screen.getAllByRole('button', { name: /Vil prøve/ });
    await user.click(first);
    expect(second).toHaveAttribute('aria-pressed', 'true');
  });

  it('har ingen axe-brudd', async () => {
    const { container } = renderWithRouter(<WineCard wine={wine} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
