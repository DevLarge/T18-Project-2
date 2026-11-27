import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithRouter } from '../../test/render';
import type { MyProfile } from './api/useMyProfile';
import { MyView } from './MyView';

const emptyList = { wines: [], totalCount: 0 };

const profile: MyProfile = {
  username: 'kari',
  createdAt: '2026-11-19T12:00:00Z',
  topFavourites: [],
  lists: { FAVOURITE: emptyList, WANT_TO_TRY: emptyList, TRIED: emptyList },
  reviews: { reviews: [], totalCount: 0 },
};

describe('MyView', () => {
  it('says that the page is loading', () => {
    renderWithRouter(<MyView loading profile={null} error={undefined} refetch={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('Laster siden din …');
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
  });

  it('offers a new attempt when the page cannot be fetched', async () => {
    const refetch = vi.fn();
    const { user } = renderWithRouter(
      <MyView loading={false} profile={null} error={new Error('Nede')} refetch={refetch} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vi fikk ikke hentet siden din akkurat nå.',
    );
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it('keeps the profile on the page when a later fetch fails', () => {
    renderWithRouter(
      <MyView loading={false} profile={profile} error={new Error('Nede')} refetch={vi.fn()} />,
    );

    expect(screen.getByText('kari')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
