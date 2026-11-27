import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { MyReview } from './api/myReviewsQuery';
import type { MyReviewsResult } from './api/useMyReviews';
import { MyReviewsView } from './MyReviewsView';

const review = (id: string): MyReview => ({
  id: `r${id}`,
  rating: 4,
  comment: null,
  createdAt: '2026-11-18T12:00:00Z',
  updatedAt: '2026-11-18T12:00:00Z',
  wine: { id, name: `Vin ${id}`, type: 'Red' },
});

const result = (changes: Partial<MyReviewsResult> = {}): MyReviewsResult => ({
  reviews: [review('1')],
  totalCount: 2,
  loading: false,
  loadingMore: false,
  hasNextPage: true,
  error: undefined,
  loadMoreError: undefined,
  loadMore: vi.fn(() => Promise.resolve()),
  refetch: vi.fn(),
  ...changes,
});

const view = (shown: MyReviewsResult) => (
  <MemoryRouter>
    <MyReviewsView
      order="NEWEST"
      onChangeOrder={vi.fn()}
      searchText=""
      onSearchTextChange={vi.fn()}
      onSearch={vi.fn()}
      search=""
      result={shown}
    />
  </MemoryRouter>
);

describe('MyReviewsView', () => {
  it('says that the reviews are loading, without claiming there are none', () => {
    render(view(result({ reviews: [], totalCount: undefined, loading: true, hasNextPage: false })));

    expect(screen.getByRole('status')).toHaveTextContent('Laster dommene …');
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Du har ikke gitt noen dommer ennå/)).not.toBeInTheDocument();
  });

  it('offers a new attempt when the reviews cannot be fetched', async () => {
    const shown = result({
      reviews: [],
      totalCount: undefined,
      hasNextPage: false,
      error: new TypeError('Failed to fetch'),
    });
    render(view(shown));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vi fikk ikke hentet dommene dine akkurat nå.',
    );
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(shown.refetch).toHaveBeenCalledOnce();
  });

  it('keeps the reviews it has when a later fetch fails', () => {
    render(view(result({ error: new Error('Nede') })));

    expect(screen.getByRole('link', { name: 'Vin 1' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that more reviews are loading', () => {
    render(view(result({ loadingMore: true })));

    expect(screen.getByRole('status')).toHaveTextContent('Laster flere dommer …');
    expect(screen.getByRole('button', { name: 'Laster …' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('replaces «Last inn flere» with a retry when the next page fails', async () => {
    const shown = result({ loadMoreError: new TypeError('Failed to fetch') });
    render(view(shown));

    expect(screen.getByRole('alert')).toHaveTextContent('Vi fikk ikke hentet flere dommer.');
    expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(shown.loadMore).toHaveBeenCalledOnce();
  });

  it('moves focus to the first new review only when the next page has arrived', async () => {
    const first = result();
    const { rerender } = render(view(first));
    await userEvent.click(screen.getByRole('button', { name: 'Last inn flere' }));

    rerender(view(result({ loadingMore: true })));
    expect(screen.getByRole('link', { name: 'Vin 1' })).not.toHaveFocus();
    rerender(view(result({ reviews: [review('1'), review('2')], hasNextPage: false })));

    expect(first.loadMore).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Vin 2' })).toHaveFocus();
  });
});
