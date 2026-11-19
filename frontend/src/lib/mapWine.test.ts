import { describe, expect, it } from 'vitest';
import { toApiWineType, toWineSummary, toWineType, type ApiWine } from './mapWine';

const apiWine: ApiWine = {
  id: '181199',
  name: 'Lauréne Pinot Noir',
  type: 'Red',
  grapes: ['Pinot Noir'],
  country: 'United States',
  countryCode: 'US',
  wineryName: 'Domaine Drouhin',
  communityRating: 4.88,
  communityRatingCount: 8,
  myLists: [],
};

describe('toWineType', () => {
  it.each([
    ['Red', 'RED'],
    ['White', 'WHITE'],
    ['Rosé', 'ROSE'],
    ['Sparkling', 'SPARKLING'],
    ['Dessert', 'DESSERT'],
    ['Dessert/Port', 'FORTIFIED'],
  ])('maps %s to %s', (apiType, expected) => {
    expect(toWineType(apiType)).toBe(expected);
  });

  it('returns null for a type the frontend does not know', () => {
    expect(toWineType('Orange')).toBeNull();
  });
});

describe('toApiWineType', () => {
  it.each([
    ['RED', 'Red'],
    ['ROSE', 'Rosé'],
    ['FORTIFIED', 'Dessert/Port'],
  ] as const)('maps %s back to %s', (type, expected) => {
    expect(toApiWineType(type)).toBe(expected);
  });
});

describe('toWineSummary', () => {
  it('maps the API fields to the shape the wine card uses', () => {
    expect(toWineSummary(apiWine)).toEqual({
      id: '181199',
      name: 'Lauréne Pinot Noir',
      type: 'RED',
      grapes: ['Pinot Noir'],
      country: 'USA',
      winery: 'Domaine Drouhin',
      community: { average: 4.88, count: 8 },
      students: null,
    });
  });

  it('uses readable text when country and winery are missing', () => {
    const wine = toWineSummary({
      ...apiWine,
      country: null,
      countryCode: null,
      wineryName: null,
    });
    expect(wine?.country).toBe('Ukjent land');
    expect(wine?.winery).toBe('Ukjent produsent');
  });

  it('returns null for a wine with an unknown type', () => {
    expect(toWineSummary({ ...apiWine, type: 'Orange' })).toBeNull();
  });
});
