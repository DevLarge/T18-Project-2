import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatStars, starFill } from '../../lib/stars';
import { Stars } from './Stars';

const ALL_STARS = [1, 2, 3, 4, 5];

describe('starFill', () => {
  it('fills whole stars, half a star, and leaves the rest empty', () => {
    expect(ALL_STARS.map((star) => starFill(star, 3.5))).toEqual([
      'full',
      'full',
      'full',
      'half',
      'empty',
    ]);
  });

  it('leaves every star empty without a rating', () => {
    expect(ALL_STARS.map((star) => starFill(star, null))).toEqual(Array(5).fill('empty'));
  });
});

describe('formatStars', () => {
  it('shows a decimal only when it is needed', () => {
    expect(formatStars(3.5)).toBe('3,5');
    expect(formatStars(4)).toBe('4');
  });
});

describe('Stars', () => {
  it('rounds to the nearest half star and gives screen readers the value as text', () => {
    render(<Stars value={4.12} />);
    expect(screen.getByText('4 av 5 stjerner')).toBeInTheDocument();
  });

  it('draws half a star', () => {
    const { container } = render(<Stars value={2.5} />);
    expect(screen.getByText('2,5 av 5 stjerner')).toBeInTheDocument();
    expect(container.querySelectorAll('clipPath')).toHaveLength(1);
  });
});
