import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { renderWithRouter } from '../../test/render';
import { SearchForm } from './SearchForm';

describe('SearchForm', () => {
  it('har et søkelandemerke og et felt med synlig ledetekst', () => {
    renderWithRouter(<SearchForm label="Hva vil du smake?" />);
    expect(screen.getByRole('search', { name: 'Søk etter vin' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Hva vil du smake?' })).toBeVisible();
  });

  it('sender brukeren til søkesiden med trimmet søkeord', async () => {
    const { user } = renderWithRouter(<SearchForm label="Søk" />);
    await user.type(screen.getByRole('searchbox', { name: 'Søk' }), '  pinot noir ');
    await user.click(screen.getByRole('button', { name: 'Søk' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/sok?q=pinot+noir');
  });

  it('kan sendes med Enter', async () => {
    const { user } = renderWithRouter(<SearchForm label="Søk" />);
    await user.type(screen.getByRole('searchbox', { name: 'Søk' }), 'riesling{Enter}');
    expect(screen.getByTestId('location')).toHaveTextContent('/sok?q=riesling');
  });

  it('tomt søk går til søkesiden uten parametere (bla i alt)', async () => {
    const { user } = renderWithRouter(<SearchForm label="Søk" />);
    await user.click(screen.getByRole('button', { name: 'Søk' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/sok$/);
  });

  it('kan styres utenfra uten å navigere', async () => {
    const onValueChange = vi.fn();
    const onSubmit = vi.fn();
    const { user } = renderWithRouter(
      <SearchForm label="Søk" value="pinot" onValueChange={onValueChange} onSubmit={onSubmit} />,
    );
    const input = screen.getByRole('searchbox', { name: 'Søk' });
    expect(input).toHaveValue('pinot');

    await user.type(input, 'x');
    expect(onValueChange).toHaveBeenCalledWith('pinotx');

    await user.click(screen.getByRole('button', { name: 'Søk' }));
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  it('har ingen axe-brudd', async () => {
    const { container } = renderWithRouter(<SearchForm label="Søk" hideLabel />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
