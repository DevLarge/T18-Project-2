import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, toFilterVariables, toSearchVariables } from './searchVariables';

describe('toSearchVariables', () => {
  it('browses the whole catalogue for an empty search', () => {
    expect(toSearchVariables({})).toEqual({ sort: 'TOP_RATED', first: PAGE_SIZE });
  });

  it('sends the search text', () => {
    expect(toSearchVariables({ q: 'pinot' }).search).toBe('pinot');
  });

  it('translates the URL filters to the API filter', () => {
    expect(
      toSearchVariables({
        types: ['FORTIFIED', 'RED'],
        countries: ['IT'],
        grapes: ['Riesling'],
        foods: ['Pizza'],
        minRating: 4,
      }).filter,
    ).toEqual({
      types: ['Dessert/Port', 'Red'],
      countryCodes: ['IT'],
      grapes: ['Riesling'],
      harmonize: ['Pizza'],
      minRating: 4,
    });
  });

  it('only sends the filters that are set', () => {
    expect(toSearchVariables({ types: ['RED'] }).filter).toEqual({ types: ['Red'] });
  });

  it('sends no filter for empty lists', () => {
    expect(toSearchVariables({ types: [] }).filter).toBeUndefined();
  });

  it.each([
    ['low', { maxAbv: 11.9 }],
    ['medium', { minAbv: 12, maxAbv: 14 }],
    ['high', { minAbv: 14.1 }],
  ] as const)('translates alcohol %s to a range without gaps', (alcohol, expected) => {
    expect(toSearchVariables({ alcohol }).filter).toEqual(expected);
  });

  it.each([
    ['rating', 'TOP_RATED'],
    ['reviews', 'MOST_RATED'],
    ['name', 'NAME_ASC'],
    ['alcohol', 'ABV_DESC'],
  ] as const)('maps sort %s to %s', (sort, expected) => {
    expect(toSearchVariables({ sort }).sort).toBe(expected);
  });
});

describe('toFilterVariables', () => {
  it('sends the search and the filters, but no sorting or page size', () => {
    expect(toFilterVariables({ q: 'pinot', types: ['RED'], sort: 'name' })).toEqual({
      search: 'pinot',
      filter: { types: ['Red'] },
    });
  });
});
