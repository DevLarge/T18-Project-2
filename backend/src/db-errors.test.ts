import { describe, expect, it } from 'vitest';
import { isForeignKeyViolation } from './db-errors';

describe('isForeignKeyViolation', () => {
  it('matches the code and the constraint name', () => {
    const error = { code: '23503', constraint: 'review_wine_id_fkey' };
    expect(isForeignKeyViolation(error, 'review_wine_id_fkey')).toBe(true);
    expect(isForeignKeyViolation(error, 'review_user_id_fkey')).toBe(false);
  });

  it('ignores other errors', () => {
    expect(
      isForeignKeyViolation(
        { code: '23505', constraint: 'review_wine_id_fkey' },
        'review_wine_id_fkey',
      ),
    ).toBe(false);
    expect(isForeignKeyViolation(new Error('Connection lost'), 'review_wine_id_fkey')).toBe(false);
    expect(isForeignKeyViolation(null, 'review_wine_id_fkey')).toBe(false);
  });
});
