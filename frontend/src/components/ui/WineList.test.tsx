import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { landingFixture } from '../../test/landingFixture';
import { renderWithRouter } from '../../test/render';
import { MemoryRouter } from 'react-router';
import { WineList } from './WineList';

type Props = Parameters<typeof WineList>[0];

const [first, second] = landingFixture.topRated;

const list = (props: Props) => (
  <MemoryRouter>
    <WineList {...props} />
  </MemoryRouter>
);

describe('WineList', () => {
  it('can be a numbered list in a row', () => {
    renderWithRouter(<WineList wines={[first, second]} label="Topp" ordered layout="row" />);

    const element = screen.getByRole('list', { name: 'Topp' });
    expect(element.tagName).toBe('OL');
    expect(element).toHaveClass('grid', 'row');
    expect(within(element).getAllByRole('article')).toHaveLength(2);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('follows each prop when it changes', () => {
    let props: Props = { wines: [first], label: 'Viner' };
    const { rerender } = render(list(props));
    const update = (changes: Partial<Props>) => {
      props = { ...props, ...changes };
      rerender(list(props));
    };
    const element = () => screen.getByRole('list');

    update({});
    expect(element().tagName).toBe('UL');
    expect(element()).not.toHaveClass('row');

    update({ headingLevel: 'h2' });
    expect(screen.getByRole('heading', { level: 2, name: first.name })).toBeInTheDocument();

    update({ renderActions: (wine) => <button type="button">Lagre {wine.name}</button> });
    expect(screen.getByRole('button', { name: `Lagre ${first.name}` })).toBeInTheDocument();

    update({ wines: [first, second] });
    expect(screen.getAllByRole('article')).toHaveLength(2);

    update({ label: 'Favoritter' });
    expect(element()).toHaveAccessibleName('Favoritter');

    update({ layout: 'row' });
    expect(element()).toHaveClass('row');

    update({ ref: { current: null } });
    expect(element()).toHaveAccessibleName('Favoritter');

    update({ ordered: true });
    update({});
    expect(element().tagName).toBe('OL');

    update({ label: 'Rangering' });
    expect(element()).toHaveAccessibleName('Rangering');

    update({ layout: 'grid' });
    expect(element()).not.toHaveClass('row');

    update({ wines: [second] });
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });
});
