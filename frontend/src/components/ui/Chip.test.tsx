import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ChipLink } from './Chip';

type Props = Parameters<typeof ChipLink>[0];

const chip = (props: Props) => (
  <MemoryRouter>
    <ChipLink {...props} />
  </MemoryRouter>
);

describe('ChipLink', () => {
  it('is a link with the default tone, named by its text, and reports clicks', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(chip({ to: '/sok', children: 'Til pizza', onClick }));

    const link = screen.getByRole('link', { name: 'Til pizza' });
    expect(link).toHaveAttribute('href', '/sok');
    expect(link).toHaveClass('default');
    await user.click(link);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('follows each prop when it changes', () => {
    let props: Props = { to: '/sok', children: 'Til pizza' };
    const { rerender } = render(chip(props));
    const update = (changes: Partial<Props>) => {
      props = { ...props, ...changes };
      rerender(chip(props));
    };

    update({});
    expect(screen.getByRole('link', { name: 'Til pizza' })).toHaveAttribute('href', '/sok');

    update({ onClick: () => undefined });
    update({ tone: 'onBrand' });
    expect(screen.getByRole('link')).toHaveClass('onBrand');

    update({ label: 'Viner til pizza' });
    expect(screen.getByRole('link')).toHaveAccessibleName('Viner til pizza');

    update({ children: 'Til fisk' });
    expect(screen.getByRole('link')).toHaveTextContent('Til fisk');

    update({ to: '/sok?mat=Fish' });
    expect(screen.getByRole('link')).toHaveAttribute('href', '/sok?mat=Fish');
  });
});
