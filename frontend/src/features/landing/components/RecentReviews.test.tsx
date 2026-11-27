import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { landingFixture } from '../../../test/landingFixture';
import { RecentReviews } from './RecentReviews';

type Props = Parameters<typeof RecentReviews>[0];

const reviews = (props: Props) => (
  <MemoryRouter>
    <RecentReviews {...props} />
  </MemoryRouter>
);

const review = landingFixture.recentReviews[0];

describe('RecentReviews', () => {
  it('invites the user to be first when there are no reviews', () => {
    const empty: Props = { reviews: [] };
    const { rerender } = render(reviews(empty));
    rerender(reviews(empty));

    expect(screen.getByText('Ingen har gitt en dom ennå. Bli den første!')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows a review without a comment, and follows new reviews and a new time', () => {
    const now = new Date(Date.parse(review.createdAt) + 2 * 3_600_000);
    let props: Props = { reviews: [{ ...review, comment: null }], now };
    const { rerender, container } = render(reviews(props));
    const update = (changes: Partial<Props>) => {
      props = { ...props, ...changes };
      rerender(reviews(props));
    };
    const time = () => container.querySelector('time')?.textContent;

    update({});
    expect(screen.getByRole('link', { name: review.wine.name })).toBeInTheDocument();
    expect(screen.getByRole('article').querySelectorAll('p')).toHaveLength(1);
    const before = time();

    update({ now: new Date(now.getTime() + 5 * 86_400_000) });
    expect(time()).not.toBe(before);

    update({ reviews: [{ ...review, comment: 'Frisk og fin.' }] });
    expect(screen.getByText('Frisk og fin.')).toBeInTheDocument();
  });
});
