import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { groupByStars } from '../../../lib/stars';
import { RatingDistribution } from './RatingDistribution';
describe('groupByStars', () => {
  it('counts half stars with the star above, from five stars to one', () => {
    expect(
      groupByStars([
        { rating: 5, count: 7 },
        { rating: 4.5, count: 1 },
        { rating: 3.5, count: 6 },
        { rating: 0.5, count: 2 },
      ]),
    ).toEqual([
      { stars: 5, count: 8 },
      { stars: 4, count: 6 },
      { stars: 3, count: 0 },
      { stars: 2, count: 0 },
      { stars: 1, count: 2 },
    ]);
  });
});

describe('RatingDistribution', () => {
  it('shows every row with the number as text', () => {
    render(
      <RatingDistribution
        distribution={[
          { rating: 5, count: 9 },
          { rating: 1, count: 1 },
        ]}
      />,
    );
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent(/5 stjerner\s*9 vurderinger/);
    expect(rows[4]).toHaveTextContent(/1 stjerne\s*1 vurdering/);
  });

  it('shows nothing when nobody has rated the wine', () => {
    const { container } = render(<RatingDistribution distribution={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('has no axe violations', async () => {
    const { container } = render(<RatingDistribution distribution={[{ rating: 4, count: 3 }]} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
