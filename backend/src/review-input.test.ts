import { describe, expect, it } from 'vitest';
import { authorName, MAX_COMMENT_LENGTH, validateReviewInput } from './review-input';

const USER_ID = '3f2a9c1e-8b4d-4e2a-9f1c-2b7d6e5a4c3b';

describe('validateReviewInput', () => {
    it('accepts a valid review and converts the wine ID to a number', () => {
        const review = validateReviewInput({ wineId: '100062', userId: USER_ID, rating: 5, comment: 'Godt!' });
        expect(review).toEqual({ wineId: 100062, userId: USER_ID, rating: 5, comment: 'Godt!' });
    });

    it('accepts whole and half stars from 0.5 to 5', () => {
        for (const rating of [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) {
            expect(validateReviewInput({ wineId: '1', userId: USER_ID, rating }).rating).toBe(rating);
        }
    });

    it('rejects ratings outside the range and values that are not half stars', () => {
        for (const rating of [0, 5.5, 6, -1, 1.25, 3.3]) {
            expect(() => validateReviewInput({ wineId: '1', userId: USER_ID, rating })).toThrow('rating');
        }
    });

    it('stores a blank comment as no comment', () => {
        expect(validateReviewInput({ wineId: '1', userId: USER_ID, rating: 4, comment: '   ' }).comment).toBeNull();
        expect(validateReviewInput({ wineId: '1', userId: USER_ID, rating: 4 }).comment).toBeNull();
    });

    it('trims the comment', () => {
        expect(validateReviewInput({ wineId: '1', userId: USER_ID, rating: 4, comment: '  Fin  ' }).comment).toBe('Fin');
    });

    it('rejects a comment that is too long', () => {
        const comment = 'a'.repeat(MAX_COMMENT_LENGTH + 1);
        expect(() => validateReviewInput({ wineId: '1', userId: USER_ID, rating: 4, comment })).toThrow('comment');
    });

    it('rejects invalid wine IDs', () => {
        for (const wineId of ['abc', '-1', '0', '1.5']) {
            expect(() => validateReviewInput({ wineId, userId: USER_ID, rating: 4 })).toThrow('wine ID');
        }
    });

    it('rejects a user ID that is not a UUID', () => {
        expect(() => validateReviewInput({ wineId: '1', userId: 'student-1', rating: 4 })).toThrow('user ID');
    });

    it('gives a BAD_USER_INPUT error so the frontend can show the message', () => {
        try {
            validateReviewInput({ wineId: '1', userId: USER_ID, rating: 9 });
        } catch (error) {
            expect((error as { extensions: { code: string } }).extensions.code).toBe('BAD_USER_INPUT');
        }
        expect.assertions(1);
    });
});

describe('authorName', () => {
    it('shows the student number', () => {
        expect(authorName(4821)).toBe('Student #4821');
    });

    it('gives different students different names', () => {
        expect(authorName(1)).not.toBe(authorName(2));
    });
});