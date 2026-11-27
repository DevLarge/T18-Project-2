import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatsBar } from './StatsBar';

const figures = () => screen.getAllByRole('definition').map((item) => item.textContent);

describe('StatsBar', () => {
  it('updates only the figure that changed', () => {
    const stats = { wineCount: 12, countryCount: 3 };
    const { rerender } = render(<StatsBar stats={stats} />);

    rerender(<StatsBar stats={stats} />);
    expect(figures()).toEqual(['12', '3']);

    // A new object with the same figures.
    rerender(<StatsBar stats={{ ...stats }} />);
    expect(figures()).toEqual(['12', '3']);

    rerender(<StatsBar stats={{ ...stats, countryCount: 4 }} />);
    expect(figures()).toEqual(['12', '4']);

    rerender(<StatsBar stats={{ wineCount: 13, countryCount: 4 }} />);
    expect(figures()).toEqual(['13', '4']);
  });
});
