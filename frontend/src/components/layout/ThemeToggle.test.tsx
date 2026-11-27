import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeToggle } from './ThemeToggle';

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe('ThemeToggle', () => {
  it('har tre valg i en gruppe med navn, og «System» er valgt som standard', () => {
    render(<ThemeToggle />);
    const group = screen.getByRole('group', { name: 'Fargetema' });
    expect(group).toBeInTheDocument();
    expect(screen.getAllByRole('radio').map((r) => r.parentElement?.textContent)).toEqual([
      'Lys',
      'Mørk',
      'System',
    ]);
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  });

  it('viser navnet ved hover, siden brede skjermer bare viser ikonet', () => {
    render(<ThemeToggle />);
    expect(screen.getAllByRole('radio').map((r) => r.closest('label')?.title)).toEqual([
      'Lys',
      'Mørk',
      'System',
    ]);
  });

  it('bytter tema når brukeren velger, og husker valget', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole('radio', { name: 'Mørk' }));
    expect(screen.getByRole('radio', { name: 'Mørk' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('theme')).toBe('dark');
  });

  it('kan styres med tastaturet', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.tab();
    expect(screen.getByRole('radio', { name: 'System' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Mørk' })).toBeChecked();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Lys' })).toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
