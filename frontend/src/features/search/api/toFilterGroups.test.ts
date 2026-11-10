import { describe, expect, it } from 'vitest';
import { toFilterGroups, type FilterOptionsData } from './toFilterGroups';

const data: FilterOptionsData = {
  filterOptions: {
    types: [
      { value: 'White', label: 'White', count: 19 },
      { value: 'Red', label: 'Red', count: 53 },
      { value: 'Orange', label: 'Orange', count: 2 },
    ],
    countries: [{ value: 'IT', label: 'Italy', count: 25 }],
    grapes: [{ value: 'Merlot', label: 'Merlot', count: 9 }],
    harmonize: [{ value: 'Beef', label: 'Beef', count: 53 }],
  },
};

const options = (state = {}) => {
  const groups = toFilterGroups(data, state);
  return Object.fromEntries(groups.map((group) => [group.key, group.options]));
};

describe('toFilterGroups', () => {
  it('has the groups in the order they are shown', () => {
    expect(toFilterGroups(data, {}).map((group) => group.legend)).toEqual([
      'Type',
      'Land',
      'Drue',
      'Passer til',
    ]);
  });

  it('shows the wine types in a fixed order and leaves out unknown types', () => {
    expect(options().types).toEqual([
      { value: 'RED', label: 'Rødvin', count: 53, selected: false },
      { value: 'WHITE', label: 'Hvitvin', count: 19, selected: false },
    ]);
  });

  it('shows countries and food in Norwegian, and keeps the API value', () => {
    expect(options().countries[0]).toMatchObject({ value: 'IT', label: 'Italia' });
    expect(options().foods[0]).toMatchObject({ value: 'Beef', label: 'Storfe' });
  });

  it('marks what is selected', () => {
    expect(options({ grapes: ['Merlot'] }).grapes[0].selected).toBe(true);
  });

  it('keeps a selected value with no hits, so the user can remove it', () => {
    const { countries } = options({ countries: ['FR'] });
    expect(countries[0]).toEqual({ value: 'FR', label: 'Frankrike', count: 0, selected: true });
    expect(countries).toHaveLength(2);
  });

  it('keeps a selected wine type with no hits', () => {
    expect(options({ types: ['SPARKLING'] }).types.at(-1)).toEqual({
      value: 'SPARKLING',
      label: 'Musserende',
      count: 0,
      selected: true,
    });
  });

  it('gives empty groups before the first response', () => {
    expect(toFilterGroups(undefined, { grapes: ['Merlot'] })[2].options).toEqual([
      { value: 'Merlot', label: 'Merlot', count: 0, selected: true },
    ]);
  });
});
