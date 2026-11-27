import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import type { FilterGroup } from '../api/toFilterGroups';
import { FilterPanel } from './FilterPanel';

type Props = Parameters<typeof FilterPanel>[0];

const options = (count: number, prefix = 'Drue') =>
  Array.from({ length: count }, (_, i) => ({
    value: `${prefix}${i + 1}`,
    label: `${prefix}${i + 1}`,
    count: i + 1,
    selected: false,
  }));

const grapes: FilterGroup = { key: 'grapes', legend: 'Drue', options: options(8) };

describe('FilterPanel', () => {
  it('leaves out a group that has no values', () => {
    render(
      <FilterPanel
        state={{}}
        groups={[{ key: 'countries', legend: 'Land', options: [] }, grapes]}
        error={undefined}
        onChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole('group', { name: 'Land' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Drue' })).toBeInTheDocument();
  });

  it.each([
    ['there is no way to retry', new Error('Nede'), undefined],
    [
      'retrying cannot help',
      new CombinedGraphQLErrors({
        errors: [{ message: 'Ugyldig', extensions: { code: 'BAD_USER_INPUT' } }],
      }),
      vi.fn(),
    ],
  ])('explains a filter error without a button when %s', (_case, error, onRetry) => {
    render(
      <FilterPanel state={{}} groups={[]} error={error} onRetry={onRetry} onChange={vi.fn()} />,
    );

    expect(screen.getByText('Vi fikk ikke hentet filtrene.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('follows new state, groups, errors and handlers', async () => {
    const user = userEvent.setup();
    const first = vi.fn();
    const onChange = vi.fn();
    const onRetry = vi.fn();
    let props: Props = { state: {}, groups: [grapes], error: undefined, onChange: first };
    const { rerender } = render(<FilterPanel {...props} />);
    const update = (changes: Partial<Props> = {}) => {
      props = { ...props, ...changes };
      rerender(<FilterPanel {...props} />);
    };
    const rating = () => screen.getByRole('combobox', { name: 'Vurdering' });
    const alcohol = () => screen.getByRole('combobox', { name: 'Alkohol' });

    update();
    expect(rating()).toHaveValue('');

    update({ onChange });
    await user.selectOptions(rating(), '4');
    expect(onChange).toHaveBeenLastCalledWith({ minRating: 4 });
    await user.selectOptions(alcohol(), 'high');
    expect(onChange).toHaveBeenLastCalledWith({ alcohol: 'high' });
    expect(first).not.toHaveBeenCalled();

    update({ state: { minRating: 4, alcohol: 'low', grapes: ['Drue2'] } });
    expect(rating()).toHaveValue('4');
    expect(alcohol()).toHaveValue('low');
    await user.selectOptions(rating(), '');
    expect(onChange).toHaveBeenLastCalledWith({ minRating: undefined });
    await user.click(screen.getByRole('checkbox', { name: 'Drue1, 1 vin' }));
    expect(onChange).toHaveBeenLastCalledWith({ grapes: ['Drue2', 'Drue1'] });

    const grapeGroup = () => screen.getByRole('group', { name: 'Drue' });
    await user.click(screen.getByRole('button', { name: 'Vis alle i Drue (8)' }));
    update();
    expect(within(grapeGroup()).getAllByRole('checkbox')).toHaveLength(8);

    update({
      groups: [{ ...grapes, options: options(9).map((o, i) => ({ ...o, selected: i === 0 })) }],
    });
    expect(within(grapeGroup()).getAllByRole('checkbox')).toHaveLength(9);
    expect(screen.getByRole('checkbox', { name: 'Drue1, 1 vin' })).toBeChecked();

    update({ groups: [{ ...grapes, legend: 'Druer' }] });
    expect(screen.getByRole('searchbox', { name: 'Søk i Druer' })).toHaveAttribute(
      'placeholder',
      'Søk i druer',
    );

    update({ error: new Error('Nede') });
    expect(screen.getByText('Vi fikk ikke hentet filtrene.')).toBeInTheDocument();

    update({ onRetry });
    update();
    await user.click(screen.getByRole('button', { name: 'Hent filtrene igjen' }));
    expect(onRetry).toHaveBeenCalledOnce();

    update({ error: new TypeError('Failed to fetch') });
    expect(screen.getByText(/Vi fikk ikke kontakt med serveren/)).toBeInTheDocument();

    update({ error: undefined });
    expect(screen.queryByText('Vi fikk ikke hentet filtrene.')).not.toBeInTheDocument();
  });
});
