import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { axe } from 'vitest-axe';
import { renderWithRouter } from '../../../test/render';
import { SUGGESTION_SETS } from '../../landing/suggestions';
import { NoResults } from './NoResults';
import type { SearchState } from '../../../lib/searchParams';

const noResults = (state: SearchState) => (
  <MemoryRouter>
    <NoResults state={state} />
  </MemoryRouter>
);

describe('NoResults', () => {
  it('helps with the search word when only a word was searched for', () => {
    renderWithRouter(<NoResults state={{ q: 'finnesikke' }} />);

    expect(screen.getByText('Ingen viner passer til «finnesikke».')).toBeInTheDocument();
    expect(screen.getByText(/navn, vingård, region og drue/)).toBeInTheDocument();
    const suggestions = screen.getByRole('list', { name: 'Forslag' });
    expect(within(suggestions).getAllByRole('link')).toHaveLength(SUGGESTION_SETS[0].length);
    expect(screen.getByRole('link', { name: 'Se alle viner' })).toHaveAttribute('href', '/sok');
  });

  it('offers the same search without filters when the filters leave nothing', () => {
    renderWithRouter(
      <NoResults state={{ q: 'pinot', types: ['WHITE'], minRating: 4.5, sort: 'name' }} />,
    );

    expect(
      screen.getByText('Ingen viner passer til «pinot» med filtrene du har valgt.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Søk etter «pinot» uten filtre' })).toHaveAttribute(
      'href',
      '/sok?q=pinot&sort=name',
    );
    expect(screen.queryByRole('list', { name: 'Forslag' })).not.toBeInTheDocument();
  });

  it('offers to reset the filters, and keeps the sorting, when there is no search word', () => {
    renderWithRouter(<NoResults state={{ types: ['RED'], sort: 'alcohol' }} />);

    expect(screen.getByText('Ingen viner passer til valgene dine.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nullstill filtre' })).toHaveAttribute(
      'href',
      '/sok?sort=alcohol',
    );
  });

  it('keeps the advice and the links up to date when the search changes', () => {
    const word: SearchState = { q: 'abc' };
    const { rerender } = render(noResults(word));
    rerender(noResults(word));
    expect(screen.getByText('Ingen viner passer til «abc».')).toBeInTheDocument();

    rerender(noResults({ q: 'def' }));
    expect(screen.getByText('Ingen viner passer til «def».')).toBeInTheDocument();

    const filtered: SearchState = { q: 'def', types: ['RED'] };
    rerender(noResults(filtered));
    rerender(noResults(filtered));
    const withoutFilters = () => screen.getByRole('link', { name: /uten filtre/ });
    expect(withoutFilters()).toHaveAttribute('href', '/sok?q=def');

    rerender(noResults({ ...filtered, sort: 'name' }));
    expect(withoutFilters()).toHaveAttribute('href', '/sok?q=def&sort=name');

    rerender(noResults({ ...filtered, q: 'ghi', sort: 'name' }));
    expect(withoutFilters()).toHaveTextContent('Søk etter «ghi» uten filtre');

    const onlyFilters: SearchState = { types: ['RED'], sort: 'name' };
    rerender(noResults(onlyFilters));
    rerender(noResults(onlyFilters));
    const reset = () => screen.getByRole('link', { name: 'Nullstill filtre' });
    expect(reset()).toHaveAttribute('href', '/sok?sort=name');

    rerender(noResults({ ...onlyFilters, sort: 'reviews' }));
    expect(reset()).toHaveAttribute('href', '/sok?sort=reviews');
  });

  it('is not announced as an error', () => {
    renderWithRouter(<NoResults state={{ q: 'finnesikke' }} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = renderWithRouter(<NoResults state={{ q: 'finnesikke' }} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
