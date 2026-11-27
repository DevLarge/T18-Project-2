import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Section } from './Section';

type Props = Parameters<typeof Section>[0];

const section = (props: Props) => (
  <MemoryRouter>
    <Section {...props} />
  </MemoryRouter>
);

describe('Section', () => {
  it('follows each prop when it changes', () => {
    let props: Props = { id: 'test', title: 'Viner', children: <p>Innhold</p> };
    const { rerender } = render(section(props));
    const update = (changes: Partial<Props>) => {
      props = { ...props, ...changes };
      rerender(section(props));
    };

    update({});
    expect(screen.getByRole('region', { name: 'Viner' })).toHaveTextContent('Innhold');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    update({ title: 'Best vurdert' });
    expect(screen.getByRole('region', { name: 'Best vurdert' })).toBeInTheDocument();

    update({ id: 'other' });
    expect(screen.getByRole('heading', { level: 2 })).toHaveAttribute('id', 'other-title');

    update({ description: 'En kort intro.' });
    expect(screen.getByText('En kort intro.')).toBeInTheDocument();

    update({ more: { to: '/sok', label: 'Se alle viner' } });
    update({});
    expect(screen.getByRole('link', { name: 'Se alle viner' })).toHaveAttribute('href', '/sok');

    update({ children: <p>Nytt innhold</p> });
    expect(screen.getByText('Nytt innhold')).toBeInTheDocument();
  });
});
