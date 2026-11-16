import { describe, expect, it } from 'vitest';
import { print } from 'graphql';
import { wishlistQuery, wishlistVariables } from './wishlistQuery';

describe('wishlistQuery', () => {
  it('asks for one field per wine, with its own variable', () => {
    const query = print(wishlistQuery(['1', '2']));
    expect(query).toContain('query Wishlist($id0: ID!, $id1: ID!)');
    expect(query).toContain('wine0: wine(id: $id0)');
    expect(query).toContain('wine1: wine(id: $id1)');
  });

  it('is still valid GraphQL with an empty list', () => {
    expect(print(wishlistQuery([]))).toContain('query Wishlist');
  });
});

describe('wishlistVariables', () => {
  it('numbers the ids in the same order', () => {
    expect(wishlistVariables(['100062', '111427'])).toEqual({
      id0: '100062',
      id1: '111427',
    });
  });
});
