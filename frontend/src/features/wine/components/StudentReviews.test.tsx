import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { createApolloCache } from '../../../lib/apollo';
import { ME_QUERY } from '../../auth/api/authQueries';
import { AuthProvider } from '../../auth/AuthProvider';
import {
  DELETE_REVIEW_MUTATION,
  SAVE_REVIEW_MUTATION,
  WINE_REVIEWS_QUERY,
} from '../api/reviewQueries';
import { StudentReviews } from './StudentReviews';

const WINE_ID = '100062';
const NOW = new Date('2026-11-13T12:00:00.000Z');

const USER = { __typename: 'User', id: '1', username: 'kari', createdAt: NOW.toISOString() };

const review = (
  rating: number,
  comment: string | null,
  id = 'r1',
  author: string | null = 'kari',
) => ({
  __typename: 'Review',
  id,
  rating,
  comment,
  author,
  updatedAt: '2026-11-13T11:00:00.000Z',
});

/** One answer to the reviews query: the wine's reviews and the user's own review. */
function reviews(
  list: ReturnType<typeof review>[],
  mine: { id: string; rating: number; comment: string | null } | null = null,
  distribution: { rating: number; count: number }[] = [],
): MockLink.MockedResponse {
  const ratings = list.map((r) => r.rating);
  return {
    request: { query: WINE_REVIEWS_QUERY, variables: { id: WINE_ID } },
    result: {
      data: {
        wine: {
          __typename: 'Wine',
          id: WINE_ID,
          studentRating: {
            __typename: 'StudentRating',
            average: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
            count: ratings.length,
          },
          ratingDistribution: distribution.map((d) => ({ __typename: 'RatingCount', ...d })),
          reviews: list,
        },
        myReview: mine && { __typename: 'Review', ...mine },
      },
    },
  };
}

/** Renders the section for a logged-in user, or for a visitor with `loggedIn: false`. */
function renderReviews(mocks: MockLink.MockedResponse[], { loggedIn = true } = {}) {
  const me: MockLink.MockedResponse = {
    request: { query: ME_QUERY },
    result: { data: { me: loggedIn ? USER : null } },
  };
  const user = userEvent.setup();
  const result = render(
    <MockedProvider mocks={[me, ...mocks]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={[`/vin/${WINE_ID}`]}>
        <AuthProvider>
          <StudentReviews wineId={WINE_ID} now={NOW} />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>,
  );
  return { user, ...result };
}

/** The reviews are in an <ol>, the distribution in a <ul>, so this picks the reviews. */
const reviewList = () => screen.findByRole('list', { name: 'Studentenes dommer' });

describe('StudentReviews', () => {
  it('shows the average, the distribution and the newest reviews', async () => {
    renderReviews([
      reviews([review(4, 'God til pizza'), review(3, null, 'r2')], null, [
        { rating: 4, count: 1 },
        { rating: 3, count: 1 },
      ]),
    ]);

    expect(await screen.findByText(/av 5 · 2 dommer/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Alle vurderinger' })).toBeInTheDocument();
    expect(within(await reviewList()).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('God til pizza')).toBeInTheDocument();
  });

  it('shows the username, and «Anonym student» for reviews written before login', async () => {
    renderReviews([reviews([review(4, null, 'r1', 'kari'), review(3, null, 'r2', null)])]);
    const list = await reviewList();
    expect(within(list).getByText(/^kari ·/)).toBeInTheDocument();
    expect(within(list).getByText(/^Anonym student ·/)).toBeInTheDocument();
  });

  it('asks visitors to log in instead of showing the form', async () => {
    renderReviews([reviews([review(4, 'God')])], { loggedIn: false });

    const link = await screen.findByRole('link', { name: 'Logg inn for å gi din dom' });
    expect(link).toHaveAttribute('href', '/konto');
    expect(screen.queryByRole('button', { name: 'Lagre dommen' })).not.toBeInTheDocument();
    // The reviews are still public.
    expect(screen.getByText('God')).toBeInTheDocument();
  });

  it('explains when nobody has reviewed the wine', async () => {
    renderReviews([reviews([])]);
    expect(await screen.findByText(/Ingen studenter har dømt denne vinen/)).toBeInTheDocument();
  });

  it('saves a review and reports it in a live region that screen readers follow', async () => {
    const saved = { id: 'r9', rating: 3.5, comment: null };
    const { user } = renderReviews([
      reviews([]),
      {
        request: {
          query: SAVE_REVIEW_MUTATION,
          variables: { input: { wineId: WINE_ID, rating: 3.5, comment: null } },
        },
        result: { data: { saveReview: { __typename: 'Review', ...saved } } },
      },
      reviews([review(3.5, null, 'r9')], saved),
    ]);

    await user.click(await screen.findByRole('radio', { name: '3,5 av 5 stjerner' }));

    // The live region must already be in the DOM, or the message is never announced.
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    await user.click(screen.getByRole('button', { name: 'Lagre dommen' }));

    expect(await screen.findByRole('button', { name: 'Oppdater dommen' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Dommen er lagret.');
    // The form is built again after the first save. Focus must not fall back to the page.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Oppdater dommen' })).toHaveFocus(),
    );
  });

  it('tells the user when saving fails', async () => {
    const { user } = renderReviews([
      reviews([]),
      {
        request: {
          query: SAVE_REVIEW_MUTATION,
          variables: { input: { wineId: WINE_ID, rating: 5, comment: null } },
        },
        error: new TypeError('Failed to fetch'),
      },
    ]);

    await user.click(await screen.findByRole('radio', { name: '5 av 5 stjerner' }));
    await user.click(screen.getByRole('button', { name: 'Lagre dommen' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Vi fikk ikke lagret dommen. Vi fikk ikke kontakt med serveren.',
      ),
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lagre dommen' })).toHaveFocus());
  });

  it('deletes the user\u2019s own review', async () => {
    const mine = { id: 'r1', rating: 4, comment: 'God' };
    const { user } = renderReviews([
      reviews([review(4, 'God')], mine),
      {
        request: { query: DELETE_REVIEW_MUTATION, variables: { wineId: WINE_ID } },
        result: { data: { deleteReview: true } },
      },
      reviews([]),
    ]);

    await user.click(await screen.findByRole('button', { name: 'Slett dommen' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Dommen er slettet.'));
    // The delete button is gone, so focus goes to the button that starts a new review.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lagre dommen' })).toHaveFocus());
  });

  it('offers a new attempt when the reviews cannot be fetched', async () => {
    renderReviews([
      {
        request: { query: WINE_REVIEWS_QUERY, variables: { id: WINE_ID } },
        error: new Error('Nede'),
      },
    ]);
    expect(await screen.findByRole('alert')).toHaveTextContent('Vi fikk ikke hentet dommene');
    expect(screen.getByRole('button', { name: 'Prøv igjen' })).toBeInTheDocument();
  });

  it('tells the user when deleting fails, and keeps the review', async () => {
    const mine = { id: 'r1', rating: 4, comment: 'God' };
    const { user } = renderReviews([
      reviews([review(4, 'God')], mine),
      {
        request: { query: DELETE_REVIEW_MUTATION, variables: { wineId: WINE_ID } },
        error: new TypeError('Failed to fetch'),
      },
    ]);

    await user.click(await screen.findByRole('button', { name: 'Slett dommen' }));

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Vi fikk ikke slettet dommen. Vi fikk ikke kontakt med serveren.',
      ),
    );
    expect(screen.getByRole('button', { name: 'Oppdater dommen' })).toBeInTheDocument();
  });

  it('sums up no reviews when the API knows nothing about the wine', async () => {
    renderReviews([
      {
        request: { query: WINE_REVIEWS_QUERY, variables: { id: WINE_ID } },
        result: { data: { wine: null, myReview: null } },
      },
    ]);

    expect(await screen.findByText(/Ingen studenter har dømt denne vinen/)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderReviews([
      reviews([review(4, 'God')], null, [{ rating: 4, count: 1 }]),
    ]);
    await reviewList();
    expect(await axe(container)).toHaveNoViolations();
  });
});
