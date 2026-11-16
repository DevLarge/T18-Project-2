import { describe, expect, it } from 'vitest';
import { MAX_COMMENT_LENGTH, validateReviewInput } from './review-input';

describe('validateReviewInput', () => {
    it('accepts a valid review and converts the wine ID to a number', () => {
        const review = validateReviewInput({ wineId: '100062', rating: 5, comment: 'Godt!' });
        expect(review).toEqual({ wineId: 100062, rating: 5, comment: 'Godt!' });
    });

    it('accepts whole and half stars from 0.5 to 5', () => {
        for (const rating of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) {
            expect(validateReviewInput({ wineId: '1', rating }).rating).toBe(rating);
        }
    });

    it('rejects ratings outside the range and values that are not half stars', () => {
        for (const rating of [0, 5.5, 6, -1, 1.25, 3.3]) {
            expect(() => validateReviewInput({ wineId: '1', rating })).toThrow('rating');
        }
    });

    it('stores a blank comment as no comment', () => {
        expect(validateReviewInput({ wineId: '1', rating: 4, comment: '   ' }).comment).toBeNull();
        expect(validateReviewInput({ wineId: '1', rating: 4 }).comment).toBeNull();
    });

    it('trims the comment', () => {
        expect(validateReviewInput({ wineId: '1', rating: 4, comment: '  Fin  ' }).comment).toBe('Fin');
    });

    it('rejects a comment that is too long', () => {
        const comment = 'a'.repeat(MAX_COMMENT_LENGTH + 1);
        expect(() => validateReviewInput({ wineId: '1', rating: 4, comment })).toThrow('comment');
    });

    it('rejects invalid wine IDs', () => {
        for (const wineId of ['abc', '-1', '0', '1.5']) {
            expect(() => validateReviewInput({ wineId, rating: 4 })).toThrow('wine ID');
        }
    });

    it('gives a BAD_USER_INPUT error so the frontend can show the message', () => {
        try {
            validateReviewInput({ wineId: '1', rating: 9 });
        } catch (error) {
            expect((error as { extensions: { code: string } }).extensions.code).toBe('BAD_USER_INPUT');
        }
        expect.assertions(1);
    });
});
