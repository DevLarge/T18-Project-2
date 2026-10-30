import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DiceFace } from './DiceFace';

describe('DiceFace', () => {
  it('har verdien som tekst for skjermlesere', () => {
    render(<DiceFace value={4} />);
    expect(screen.getByText('Terningkast 4 av 5')).toBeInTheDocument();
  });

  it('tegner like mange prikker som verdien', () => {
    const { container } = render(<DiceFace value={3} />);
    expect(container.querySelectorAll('circle')).toHaveLength(3);
  });

  it('klemmer verdier utenfor 1–5', () => {
    render(
      <>
        <DiceFace value={9} />
        <DiceFace value={0} />
      </>,
    );
    expect(screen.getByText('Terningkast 5 av 5')).toBeInTheDocument();
    expect(screen.getByText('Terningkast 1 av 5')).toBeInTheDocument();
  });
});
