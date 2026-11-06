import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, toSearchVariables } from './searchVariables';

describe('toSearchVariables', () => {
  it('browses the whole catalogue for an empty search', () => {
    expect(toSearchVariables({})).toEqual({ sort: 'TOP_RATED', first: PAGE_SIZE });
  });

  it('sends the search text', () => {
    expect(toSearchVariables({ q: 'pinot' }).search).toBe('pinot');
  });

  it('translates the URL filters to the API filter', () => {
    expect(
      toSearchVariables({ type: 'FORTIFIED', country: 'IT', grape: 'Riesling', food: 'Pizza' })
        .filter,
    ).toEqual({
      types: ['Dessert/Port'],
      countryCodes: ['IT'],
      grapes: ['Riesling'],
      harmonize: ['Pizza'],
    });
  });

  it('only sends the filters that are set', () => {
    expect(toSearchVariables({ type: 'RED' }).filter).toEqual({ types: ['Red'] });
  });

  it.each([
    ['relevance', 'TOP_RATED'],
    ['rating', 'TOP_RATED'],
    ['reviews', 'MOST_RATED'],
    ['name', 'NAME_ASC'],
  ] as const)('maps sort %s to %s', (sort, expected) => {
    expect(toSearchVariables({ sort }).sort).toBe(expected);
  });
});
