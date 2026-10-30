import { describe, expect, it } from 'vitest';
import { buildSearchUrl, parseSearchParams, toSearchParams } from './searchParams';

describe('buildSearchUrl', () => {
  it('gir /sok uten parametere når tilstanden er tom', () => {
    expect(buildSearchUrl()).toBe('/sok');
    expect(buildSearchUrl({ q: '   ' })).toBe('/sok');
  });

  it('trimmer og slår sammen mellomrom i fritekst', () => {
    expect(buildSearchUrl({ q: '  pinot   noir ' })).toBe('/sok?q=pinot+noir');
  });

  it('bruker norske slugs for vintype', () => {
    expect(buildSearchUrl({ type: 'RED' })).toBe('/sok?type=rodvin');
    expect(buildSearchUrl({ type: 'ROSE' })).toBe('/sok?type=rose');
  });

  it('har fast rekkefølge på parametere uavhengig av input', () => {
    expect(buildSearchUrl({ food: 'Pizza', q: 'chianti', country: 'Italia', type: 'RED' })).toBe(
      '/sok?q=chianti&type=rodvin&land=Italia&mat=Pizza',
    );
  });

  it('utelater standardsortering, men tar med andre', () => {
    expect(buildSearchUrl({ sort: 'relevance' })).toBe('/sok');
    expect(buildSearchUrl({ sort: 'rating' })).toBe('/sok?sort=rating');
  });

  it('koder spesialtegn', () => {
    expect(buildSearchUrl({ q: 'rosé & bobler' })).toBe('/sok?q=ros%C3%A9+%26+bobler');
  });
});

describe('parseSearchParams', () => {
  it('er den omvendte av toSearchParams', () => {
    const state = {
      q: 'riesling',
      type: 'WHITE',
      country: 'Tyskland',
      grape: 'Riesling',
      food: 'Fisk',
      sort: 'rating',
    } as const;
    expect(parseSearchParams(toSearchParams(state))).toEqual(state);
  });

  it('ignorerer ukjente vintyper og sorteringer', () => {
    expect(parseSearchParams(new URLSearchParams('type=oel&sort=pris'))).toEqual({});
  });

  it('ignorerer tomme verdier', () => {
    expect(parseSearchParams(new URLSearchParams('q=%20&land='))).toEqual({});
  });
});
