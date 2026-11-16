// Checks and cleans the input to saveReview. Kept separate from the database so it is easy to test.
import { GraphQLError } from 'graphql';

// Half stars from 0.5 to 5. Change together with the CHECK in the review migrations.
export const MIN_RATING = 0.5;
export const MAX_RATING = 5;
export const MAX_COMMENT_LENGTH = 500;

/** The author is never part of the input: it is always the logged-in user. */
export interface ReviewInput {
    wineId: string;
    rating: number;
    comment?: string | null;
}

export interface ValidReview {
    wineId: number;
    rating: number;
    comment: string | null;
}

function badInput(message: string): GraphQLError {
    return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

export function validateWineId(value: string): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) throw badInput('Invalid wine ID.');
    return id;
}

export function validateReviewInput(input: ReviewInput): ValidReview {
    const { rating } = input;
    // Whole or half stars: the rating times two must be a whole number.
    if (!Number.isInteger(rating * 2) || rating < MIN_RATING || rating > MAX_RATING) {
        throw badInput(`The rating must be from ${MIN_RATING} to ${MAX_RATING} in half stars.`);
    }

    // An empty or blank comment is stored as no comment.
    const comment = input.comment?.trim() || null;
    if (comment && comment.length > MAX_COMMENT_LENGTH) {
        throw badInput(`The comment can be at most ${MAX_COMMENT_LENGTH} characters.`);
    }

    return {
        wineId: validateWineId(input.wineId),
        rating,
        comment,
    };
}
