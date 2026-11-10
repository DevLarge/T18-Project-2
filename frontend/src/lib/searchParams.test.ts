import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  buildSearchUrl,
  parseSearchParams,
  toggleValue,
  toSearchParams,
  type SearchState,
} from './searchParams';

describe('buildSearchUrl', () => {
  it('gir /sok uten parametere når tilstanden er tom', () => {
    expect(buildSearchUrl()).toBe('/sok');
    expect(buildSearchUrl({ q: '   ' })).toBe('/sok');
    expect(buildSearchUrl({ types: [], grapes: [] })).toBe('/sok');
  });

  it('trimmer og slår sammen mellomrom i fritekst', () => {
    expect(buildSearchUrl({ q: '  pinot   noir ' })).toBe('/sok?q=pinot+noir');
  });

  it('bruker norske slugs for vintype', () => {
    expect(buildSearchUrl({ types: ['RED'] })).toBe('/sok?type=rodvin');
    expect(buildSearchUrl({ types: ['ROSE'] })).toBe('/sok?type=rose');
  });

  it('gjentar parameteren når flere verdier er valgt', () => {
    expect(buildSearchUrl({ countries: ['IT', 'FR'] })).toBe('/sok?land=FR&land=IT');
  });

  it('gir samme URL uansett rekkefølgen brukeren valgte i', () => {
    expect(buildSearchUrl({ types: ['WHITE', 'RED'] })).toBe(
      buildSearchUrl({ types: ['RED', 'WHITE'] }),
    );
  });

  it('har fast rekkefølge på parametere uavhengig av input', () => {
    expect(
      buildSearchUrl({ foods: ['Pizza'], q: 'chianti', countries: ['IT'], types: ['RED'] }),
    ).toBe('/sok?q=chianti&type=rodvin&land=IT&mat=Pizza');
  });

  it('tar med minimumsvurdering, alkohol og sortering', () => {
    expect(buildSearchUrl({ minRating: 4, alcohol: 'high', sort: 'name' })).toBe(
      '/sok?vurdering=4&alkohol=hoy&sort=name',
    );
  });

  it('koder spesialtegn', () => {
    expect(buildSearchUrl({ q: 'rosé & bobler' })).toBe('/sok?q=ros%C3%A9+%26+bobler');
  });
});

describe('parseSearchParams', () => {
  it('er den omvendte av toSearchParams', () => {
    const state: SearchState = {
      q: 'riesling',
      types: ['RED', 'WHITE'],
      countries: ['DE'],
      grapes: ['Riesling'],
      foods: ['Fish'],
      minRating: 3.5,
      alcohol: 'low',
      sort: 'rating',
    };
    expect(parseSearchParams(toSearchParams(state))).toEqual(state);
  });

  it('ignorerer ukjente verdier', () => {
    expect(
      parseSearchParams(new URLSearchParams('type=oel&sort=pris&vurdering=9&alkohol=mye')),
    ).toEqual({});
  });

  it('beholder gyldige verdier når en annen er ugyldig', () => {
    expect(parseSearchParams(new URLSearchParams('type=oel&type=rodvin'))).toEqual({
      types: ['RED'],
    });
  });

  it('fjerner dubletter', () => {
    expect(parseSearchParams(new URLSearchParams('land=IT&land=IT'))).toEqual({
      countries: ['IT'],
    });
  });

  it('ignorerer tomme verdier', () => {
    expect(parseSearchParams(new URLSearchParams('q=%20&land='))).toEqual({});
  });
});

describe('toggleValue', () => {
  it('legger til en verdi som ikke er valgt', () => {
    expect(toggleValue(['A'], 'B')).toEqual(['A', 'B']);
    expect(toggleValue(undefined, 'A')).toEqual(['A']);
  });

  it('fjerner en verdi som er valgt', () => {
    expect(toggleValue(['A', 'B'], 'A')).toEqual(['B']);
  });
});

describe('activeFilterCount', () => {
  it('teller hver valgte verdi, men ikke søkeord og sortering', () => {
    expect(
      activeFilterCount({
        q: 'pinot',
        sort: 'name',
        types: ['RED', 'WHITE'],
        foods: ['Pizza'],
        minRating: 4,
        alcohol: 'low',
      }),
    ).toBe(5);
  });

  it('er null uten filtre', () => {
    expect(activeFilterCount({ q: 'pinot' })).toBe(0);
  });
});
