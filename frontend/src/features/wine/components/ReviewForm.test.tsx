import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { axe } from 'vitest-axe';
import { MAX_COMMENT_LENGTH, ReviewForm } from './ReviewForm';

function renderForm(props: Partial<ComponentProps<typeof ReviewForm>> = {}) {
  const onSave = vi.fn();
  const onDelete = vi.fn();
  const user = userEvent.setup();
  const result = render(
    <ReviewForm myReview={null} saving={false} onSave={onSave} onDelete={onDelete} {...props} />,
  );
  return { user, onSave, onDelete, ...result };
}

const commentField = () => screen.getByLabelText('Kommentar (valgfritt)');

describe('ReviewForm', () => {
  it('has ten choices from half a star to five stars in one group', () => {
    renderForm();
    const group = screen.getByRole('group', { name: 'Gi din dom' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(10);
    expect(radios[0]).toHaveAccessibleName('0,5 av 5 stjerner');
    expect(radios[9]).toHaveAccessibleName('5 av 5 stjerner');
  });

  it('saves half stars', async () => {
    const { user, onSave } = renderForm();
    await user.click(screen.getByRole('radio', { name: '3,5 av 5 stjerner' }));
    await user.click(screen.getByRole('button', { name: 'Lagre dommen' }));
    expect(onSave).toHaveBeenCalledWith({ rating: 3.5, comment: '' });
  });

  it('shows the chosen score as text', async () => {
    const { user } = renderForm();
    expect(screen.getByText('Velg antall stjerner')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '2,5 av 5 stjerner' }));
    expect(screen.getByText('2,5 av 5')).toBeInTheDocument();
  });

  it('saves the chosen stars and the comment', async () => {
    const { user, onSave } = renderForm();
    await user.click(screen.getByRole('radio', { name: '4 av 5 stjerner' }));
    await user.type(commentField(), 'Fin til pizza');
    await user.click(screen.getByRole('button', { name: 'Lagre dommen' }));
    expect(onSave).toHaveBeenCalledWith({ rating: 4, comment: 'Fin til pizza' });
  });

  it('does not save without stars, and only then marks the stars as invalid', async () => {
    const { user, onSave } = renderForm();
    const firstStar = screen.getByRole('radio', { name: '0,5 av 5 stjerner' });
    expect(firstStar).toHaveAttribute('aria-invalid', 'false');

    await user.click(screen.getByRole('button', { name: 'Lagre dommen' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(firstStar).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows the saved review and can delete it', async () => {
    const { user, onDelete } = renderForm({ myReview: { rating: 2, comment: 'For søt' } });
    expect(screen.getByRole('radio', { name: '2 av 5 stjerner' })).toBeChecked();
    expect(commentField()).toHaveValue('For søt');
    expect(screen.getByRole('button', { name: 'Oppdater dommen' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Slett dommen' }));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('has no delete button before the user has saved a review', () => {
    renderForm();
    expect(screen.queryByRole('button', { name: 'Slett dommen' })).not.toBeInTheDocument();
  });

  it('counts the characters and has the same limit as the API', async () => {
    const { user } = renderForm();
    expect(commentField()).toHaveAttribute('maxlength', String(MAX_COMMENT_LENGTH));
    await user.type(commentField(), 'Hei');
    expect(screen.getByText(`3 av ${MAX_COMMENT_LENGTH} tegn`)).toBeInTheDocument();
  });

  it('disables the buttons while saving', () => {
    renderForm({ myReview: { rating: 3, comment: null }, saving: true });
    expect(screen.getByRole('button', { name: 'Oppdater dommen' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Slett dommen' })).toBeDisabled();
  });

  it('has no axe violations', async () => {
    const { container } = renderForm({ myReview: { rating: 4, comment: 'God' } });
    expect(await axe(container)).toHaveNoViolations();
  });
});
