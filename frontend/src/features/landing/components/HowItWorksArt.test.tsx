import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { CompareArt, RateArt, SearchArt } from './HowItWorksArt';

describe('HowItWorksArt', () => {
  it.each([
    ['search', SearchArt],
    ['compare', CompareArt],
    ['rate', RateArt],
  ])('keeps the %s drawing hidden and unchanged when rendered again', (_name, Art) => {
    const { container, rerender } = render(<Art />);
    const drawing = container.innerHTML;

    rerender(<Art />);

    expect(container.innerHTML).toBe(drawing);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
