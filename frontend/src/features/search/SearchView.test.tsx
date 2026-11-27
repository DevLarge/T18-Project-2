import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockedProvider } from '@apollo/client/testing/react';
import { MemoryRouter } from 'react-router';
import { createApolloCache } from '../../lib/apollo';
import { meMock } from '../../test/authMocks';
import { landingFixture } from '../../test/landingFixture';
import { AuthProvider } from '../auth/AuthProvider';
import { SearchView } from './SearchView';

type Props = Parameters<typeof SearchView>[0];

function Providers({ children }: { children: ReactNode }) {
  return (
    <MockedProvider mocks={[meMock()]} cache={createApolloCache()}>
      <MemoryRouter initialEntries={['/sok']}>
        <AuthProvider>{children}</AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  );
}

const [first, second] = landingFixture.topRated;

const baseProps: Props = {
  wines: [first],
  totalCount: 2,
  loading: false,
  loadingMore: false,
  error: undefined,
  loadMoreError: undefined,
  hasNextPage: false,
  loadMore: () => Promise.resolve(),
  refetch: () => undefined,
  query: undefined,
  text: '',
  onTextChange: () => undefined,
  onSubmit: () => undefined,
  state: {},
  filterGroups: [],
  filtersError: undefined,
  onRetryFilters: () => undefined,
  onChangeSearch: () => undefined,
};

function renderView(overrides: Partial<Props> = {}) {
  const user = userEvent.setup();
  let props = { ...baseProps, ...overrides };
  const { rerender } = render(<SearchView {...props} />, { wrapper: Providers });
  const update = (changes: Partial<Props> = {}) => {
    props = { ...props, ...changes };
    rerender(<SearchView {...props} />);
  };
  return { user, update };
}

const status = () => screen.getByRole('status');

describe('SearchView', () => {
  it('moves focus to the number of hits from «Hopp til resultatene»', async () => {
    const { user } = renderView();
    await user.click(screen.getByRole('link', { name: 'Hopp til resultatene' }));
    expect(status()).toHaveFocus();
  });

  it('says nothing in the live region before the number of hits is known', () => {
    renderView({ wines: [], totalCount: undefined });
    expect(status()).toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Filtrer' })).toBeInTheDocument();
  });

  it('keeps the status, the results and the buttons in step with new props', async () => {
    const { user, update } = renderView();
    update();
    expect(status()).toHaveTextContent('Viser 1 av 2 viner');

    update({ query: 'cava' });
    expect(status()).toHaveTextContent('for «cava»');

    update({ wines: [first, second] });
    expect(screen.getAllByRole('article')).toHaveLength(2);

    update({ totalCount: 5 });
    expect(status()).toHaveTextContent('Viser 2 av 5 viner');

    update({ loadingMore: true });
    expect(status()).toHaveTextContent('Laster flere viner …');

    update({ loadingMore: false, loading: true });
    expect(status()).toHaveTextContent('Søker …');
    update({ loading: false });

    const loadMore = vi.fn(() => Promise.resolve());
    update({ hasNextPage: true });
    update({ loadMore });
    update();
    await user.click(screen.getByRole('button', { name: 'Last inn flere' }));
    expect(loadMore).toHaveBeenCalledOnce();

    const nextLoadMore = vi.fn(() => Promise.resolve());
    update({ loadMoreError: new TypeError('Failed to fetch') });
    update({ loadMore: nextLoadMore });
    update();
    expect(screen.queryByRole('button', { name: 'Last inn flere' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(nextLoadMore).toHaveBeenCalledOnce();

    update({ loadMoreError: undefined, hasNextPage: false });
    const refetch = vi.fn();
    update({ error: new Error('Nede') });
    update({ refetch });
    expect(status()).toBeEmptyDOMElement();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Prøv igjen' }));
    expect(refetch).toHaveBeenCalledOnce();

    update({ error: undefined, wines: [], totalCount: 0 });
    update();
    expect(status()).toHaveTextContent('Ingen treff');

    update({ state: { types: ['RED'] } });
    expect(screen.getByRole('link', { name: 'Nullstill filtre' })).toBeInTheDocument();
  });

  it('passes new text and handlers on to the search field, the filters and the sorting', async () => {
    const { user, update } = renderView();
    const onTextChange = vi.fn();
    const onSubmit = vi.fn();
    const onChangeSearch = vi.fn();
    const onRetryFilters = vi.fn();
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };

    update({ text: 'cava' });
    expect(screen.getByRole('searchbox', { name: 'Søk etter vin' })).toHaveValue('cava');
    update({ onTextChange });
    update({ onSubmit });
    await user.type(screen.getByRole('searchbox', { name: 'Søk etter vin' }), 's{Enter}');
    expect(onTextChange).toHaveBeenCalledWith('cavas');
    expect(onSubmit).toHaveBeenCalledOnce();

    update({ state: { sort: 'name' } });
    expect(screen.getByRole('combobox', { name: 'Sorter etter' })).toHaveValue('name');
    update({ onChangeSearch });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sorter etter' }), 'alcohol');
    expect(onChangeSearch).toHaveBeenCalledWith({ sort: 'alcohol' });

    update({
      filterGroups: [
        {
          key: 'countries',
          legend: 'Land',
          options: [{ value: 'IT', label: 'Italia', count: 3, selected: false }],
        },
      ],
    });
    update({ filtersError: new Error('Nede') });
    update({ onRetryFilters });
    await user.click(screen.getByRole('button', { name: 'Filtrer' }));
    await user.click(screen.getByRole('button', { name: 'Hent filtrene igjen', hidden: true }));
    expect(onRetryFilters).toHaveBeenCalledOnce();
    expect(
      screen.getByRole('checkbox', { name: 'Italia, 3 viner', hidden: true }),
    ).toBeInTheDocument();
  });
});
