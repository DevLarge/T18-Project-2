import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { WineCard } from '../../../components/ui/WineCard';
import type { WineSummary } from '../../../lib/types';
import { AuthReady } from '../../../test/AuthReady';
import { meMock, TEST_USER } from '../../../test/authMocks';
import { renderWithRouter } from '../../../test/render';
import { SET_WINE_IN_LIST_MUTATION } from '../api/listQueries';
import { wineCardActions } from './wineCardActions';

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

/** A wine card with the heart and the bookmark, as on the pages. */
function CardWithButtons() {
  return <WineCard wine={wine} actions={wineCardActions(wine)} />;
}

describe('WineCardListButtons', () => {
  it('har hjerte og bokmerke som toggle-knapper med vinnavnet i navnet', () => {
    renderWithRouter(<CardWithButtons />);
    for (const name of ['Favoritt Mosel Riesling Kabinett', 'Vil prøve Mosel Riesling Kabinett']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('lagrer favoritten med en gang, og alle kort med samme vin viser det', async () => {
    const { user } = renderWithRouter(
      <>
        <CardWithButtons />
        <CardWithButtons />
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
        <CardWithButtons />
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
        <CardWithButtons />
        <AuthReady />
      </>,
      { route: '/sok?q=riesling' },
    );
    await screen.findByTestId('auth-ready');

    await user.click(screen.getByRole('button', { name: 'Vil prøve Mosel Riesling Kabinett' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/konto');
  });

  it.each([
    ['Favoritt', 'FAVOURITE'],
    ['Vil prøve', 'WANT_TO_TRY'],
  ])('sier fra og angrer når «%s» ikke kan lagres', async (label, list) => {
    const failed = {
      request: {
        query: SET_WINE_IN_LIST_MUTATION,
        variables: { wineId: wine.id, list, inList: true },
      },
      error: new TypeError('Failed to fetch'),
    };
    const { user } = renderWithRouter(
      <>
        <CardWithButtons />
        <AuthReady />
      </>,
      { mocks: [meMock(TEST_USER), failed] },
    );
    await screen.findByTestId('auth-ready');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: `${label} ${wine.name}` });

    await user.click(button);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Vi fikk ikke lagret endringen. Vi fikk ikke kontakt med serveren.',
    );
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('har ingen axe-brudd på et kort', async () => {
    const { container } = renderWithRouter(<CardWithButtons />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
