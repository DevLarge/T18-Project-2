import { describe, expect, it } from 'vitest';
import type { ApiWine } from '../../../lib/mapWine';
import { toLandingData, type LandingQueryData } from './toLandingData';

const wine = (id: string, type = 'Red'): ApiWine => ({
  id,
  name: `Wine ${id}`,
  type,
  grapes: [],
  country: 'France',
  countryCode: 'FR',
  wineryName: 'Winery',
  communityRating: 4,
  communityRatingCount: 10,
  myLists: [],
});

const query = (wines: ApiWine[] = [wine('1')]): LandingQueryData => ({
  topRated: { totalCount: 100, edges: wines.map((node) => ({ node })) },
  filterOptions: {
    types: [
      { value: 'Red', count: 53 },
      { value: 'Dessert', count: 8 },
      { value: 'Dessert/Port', count: 5 },
      { value: 'Orange', count: 2 },
    ],
    countries: [{ value: 'FR' }, { value: 'IT' }],
  },
  recentReviews: [],
});

describe('toLandingData', () => {
  it('counts wines and countries for the stats', () => {
    expect(toLandingData(query()).stats).toEqual({ wineCount: 100, countryCount: 2 });
  });

  it('maps wine types to categories and leaves out unknown types', () => {
    expect(toLandingData(query()).categories).toEqual([
      { type: 'RED', count: 53 },
      { type: 'DESSERT', count: 8 },
      { type: 'FORTIFIED', count: 5 },
    ]);
  });

  it('maps the top rated wines and leaves out wines with an unknown type', () => {
    const { topRated } = toLandingData(query([wine('1'), wine('2', 'Orange'), wine('3', 'White')]));
    expect(topRated.map((w) => w.id)).toEqual(['1', '3']);
  });

  it('maps recent reviews and leaves out wines with an unknown type', () => {
    const review = (id: string, type: string) => ({
      id,
      rating: 4,
      comment: null,
      author: 'Student #1',
      createdAt: '2026-11-12T10:00:00.000Z',
      wine: { id: '1', name: 'Wine 1', type },
    });
    const { recentReviews } = toLandingData({
      ...query(),
      recentReviews: [review('a', 'Red'), review('b', 'Orange')],
    });
    expect(recentReviews.map((r) => r.id)).toEqual(['a']);
    expect(recentReviews[0].wine.type).toBe('RED');
  });
});
