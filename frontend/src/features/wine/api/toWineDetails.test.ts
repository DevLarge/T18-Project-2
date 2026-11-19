import { describe, expect, it } from 'vitest';
import { toWineDetails, type ApiWineDetails } from './toWineDetails';

const apiWine: ApiWineDetails = {
  id: '100062',
  name: 'Origem Merlot',
  type: 'Red',
  grapes: ['Merlot'],
  country: 'Brazil',
  countryCode: 'BR',
  regionName: 'Vale dos Vinhedos',
  wineryName: 'Casa Valduga',
  website: 'http://www.casavalduga.com.br',
  elaborate: 'Varietal/100%',
  harmonize: ['Beef', 'Pizza'],
  abv: 13,
  body: 'Full-bodied',
  acidity: 'Medium',
  vintages: [2020, 2005, 2012],
  communityRating: 4.1,
  communityRatingCount: 12,
  myLists: [],
};

describe('toWineDetails', () => {
  it('uses Norwegian text for what the user reads', () => {
    expect(toWineDetails(apiWine)).toMatchObject({
      country: 'Brasil',
      body: 'Fyldig',
      acidity: 'Middels',
      style: 'Én drue',
    });
  });

  it('keeps the API value of a food pairing for the search link', () => {
    expect(toWineDetails(apiWine)?.foods[0]).toEqual({ value: 'Beef', label: 'Storfe' });
  });

  it('describes the vintages as a range', () => {
    expect(toWineDetails(apiWine)?.vintages).toBe('2005–2020');
  });

  it('shows a single vintage as one year', () => {
    expect(toWineDetails({ ...apiWine, vintages: [2019] })?.vintages).toBe('2019');
  });

  it('has no vintages text when the list is empty', () => {
    expect(toWineDetails({ ...apiWine, vintages: [] })?.vintages).toBeNull();
  });

  it('handles missing optional fields', () => {
    const wine = toWineDetails({
      ...apiWine,
      countryCode: null,
      country: null,
      body: null,
      acidity: null,
      elaborate: null,
      abv: null,
      regionName: null,
    });
    expect(wine).toMatchObject({
      country: 'Ukjent land',
      body: null,
      acidity: null,
      style: null,
      abv: null,
      region: null,
    });
  });

  it('uses the country name from the API when the code is unknown', () => {
    expect(toWineDetails({ ...apiWine, countryCode: '!!' })?.country).toBe('Brazil');
  });

  it.each(['javascript:alert(1)', 'ftp://example.com', 'www.example.com', ''])(
    'leaves out the unsafe or incomplete website %s',
    (website) => {
      expect(toWineDetails({ ...apiWine, website })?.website).toBeNull();
    },
  );

  it('keeps a normal website', () => {
    expect(toWineDetails(apiWine)?.website).toBe('http://www.casavalduga.com.br');
  });

  it('returns null for a wine with an unknown type', () => {
    expect(toWineDetails({ ...apiWine, type: 'Orange' })).toBeNull();
  });
});
