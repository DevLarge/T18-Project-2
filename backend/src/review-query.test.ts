import { describe, expect, it } from 'vitest';
import { buildUserReviewsQuery } from './review-query';
import { MAX_SEARCH_WORDS } from './wine-query';

// Which reviews a search finds is tested against PostgreSQL in review-api.db.test.ts. These tests
// cover what can be checked without a database: the SQL that is built and its parameters.

const base = { userId: 7, first: 10, afterId: null };

describe('buildUserReviewsQuery', () => {
  it('lists every review of the user, newest first, without a search', () => {
    const query = buildUserReviewsQuery(base);
    expect(query.listSql).toContain('WHERE review.user_id = $1');
    expect(query.listSql).toContain('ORDER BY review.id DESC');
    expect(query.listSql).not.toContain('JOIN');
    expect(query.listParams).toEqual([7, 11]);
    expect(query.countParams).toEqual([7]);
  });

  it('pages after the cursor in either order, and the count ignores the cursor', () => {
    const newest = buildUserReviewsQuery({ ...base, afterId: 40 });
    expect(newest.listSql).toContain('review.id < $2');
    const oldest = buildUserReviewsQuery({ ...base, order: 'OLDEST', afterId: 40 });
    expect(oldest.listSql).toContain('review.id > $2');
    expect(oldest.listSql).toContain('ORDER BY review.id ASC');
    expect(oldest.countSql).not.toContain('review.id');
  });

  it('treats a blank search as no search', () => {
    expect(buildUserReviewsQuery({ ...base, search: '   ' })).toEqual(buildUserReviewsQuery(base));
  });

  it('needs every word in the wine name or the comment, folded like the search words', () => {
    const query = buildUserReviewsQuery({ ...base, search: 'Chianti  LAM' });
    expect(query.listParams).toEqual([7, '%chianti%', '%lam%', 11]);
    expect(query.listSql).toContain('(folded.wine_name LIKE $2 OR folded.comment LIKE $2)');
    expect(query.listSql).toContain('(folded.wine_name LIKE $3 OR folded.comment LIKE $3)');
    // The page and the count filter the same way.
    expect(query.countSql).toContain('folded.comment LIKE $3');
    expect(query.countParams).toEqual([7, '%chianti%', '%lam%']);
  });

  it('folds the search words: no accents, lowercase, each word once', () => {
    expect(buildUserReviewsQuery({ ...base, search: 'Rosé ROSE rosé' }).listParams).toEqual([
      7,
      '%rose%',
      11,
    ]);
  });

  it('matches % and _ in the search literally', () => {
    expect(buildUserReviewsQuery({ ...base, search: '100% a_b' }).listParams).toEqual([
      7,
      '%100\\%%',
      '%a\\_b%',
      11,
    ]);
  });

  it('never puts the search text in the SQL itself', () => {
    const query = buildUserReviewsQuery({ ...base, search: "x'; DROP TABLE review; --" });
    expect(query.listSql).not.toContain('DROP');
    expect(query.countSql).not.toContain('DROP');
  });

  it('uses at most MAX_SEARCH_WORDS words', () => {
    const search = Array.from({ length: MAX_SEARCH_WORDS + 5 }, (_, i) => `ord${i}`).join(' ');
    const { countParams } = buildUserReviewsQuery({ ...base, search });
    expect(countParams).toHaveLength(1 + MAX_SEARCH_WORDS);
  });
});
