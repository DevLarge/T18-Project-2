import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';

type Props = Parameters<typeof EmptyState>[0];

describe('EmptyState', () => {
  it('shows only the title, as plain text, when it gets nothing else', () => {
    const { container } = render(<EmptyState icon="bottle" title="Tom liste" />);

    expect(screen.getByText('Tom liste').tagName).toBe('P');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('can make the title the page heading', () => {
    render(<EmptyState icon="signpost" title="Fant ikke siden" titleAs="h1" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Fant ikke siden' })).toBeInTheDocument();
  });

  it('follows each prop when it changes', () => {
    let props: Props = { icon: 'search', title: 'Ingen treff' };
    const { rerender, container } = render(<EmptyState {...props} />);
    const update = (changes: Partial<Props>) => {
      props = { ...props, ...changes };
      rerender(<EmptyState {...props} />);
    };
    const drawing = () => container.querySelector('svg')?.innerHTML;

    const search = drawing();
    update({});
    expect(drawing()).toBe(search);

    const drawings = new Set([search]);
    for (const icon of ['bottle', 'signpost', 'search', 'bottle', 'signpost'] as const) {
      update({ icon });
      update({});
      drawings.add(drawing());
    }
    expect(drawings.size).toBe(3);

    update({ titleAs: 'h2' });
    expect(screen.getByRole('heading', { level: 2, name: 'Ingen treff' })).toBeInTheDocument();

    update({ title: 'Fortsatt tomt' });
    expect(screen.getByRole('heading', { name: 'Fortsatt tomt' })).toBeInTheDocument();

    update({ children: <span>Prøv noe annet.</span> });
    expect(screen.getByText('Prøv noe annet.')).toBeInTheDocument();

    update({ actions: <button type="button">Gå videre</button> });
    expect(screen.getByRole('button', { name: 'Gå videre' })).toBeInTheDocument();

    update({ children: undefined });
    expect(screen.queryByText('Prøv noe annet.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gå videre' })).toBeInTheDocument();
  });
});
