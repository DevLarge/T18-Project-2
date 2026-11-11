// Checks and cleans the input to saveReview. Kept separate from the database so it is easy to test.
import { GraphQLError } from 'graphql';

export const MIN_RATING = 1;
export const MAX_RATING = 6; // Die roll. Change together with the CHECK in the review migration.
export const MAX_COMMENT_LENGTH = 500;

export interface ReviewInput {
    wineId: string;
    userId: string;
    rating: number;
    comment?: string | null;
}

export interface ValidReview {
    wineId: number;
    userId: string;
    rating: number;
    comment: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function badInput(message: string): GraphQLError {
    return new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });
}

export function validateWineId(value: string): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) throw badInput('Invalid wine ID.');
    return id;
}

export function validateUserId(value: string): string {
    if (!UUID.test(value)) throw badInput('Invalid user ID.');
    return value.toLowerCase();
}

export function validateReviewInput(input: ReviewInput): ValidReview {
    const { rating } = input;
    if (!Number.isInteger(rating) || rating < MIN_RATING || rating > MAX_RATING) {
        throw badInput(`The rating must be a whole number from ${MIN_RATING} to ${MAX_RATING}.`);
    }

    // An empty or blank comment is stored as no comment.
    const comment = input.comment?.trim() || null;
    if (comment && comment.length > MAX_COMMENT_LENGTH) {
        throw badInput(`The comment can be at most ${MAX_COMMENT_LENGTH} characters.`);
    }

    return {
        wineId: validateWineId(input.wineId),
        userId: validateUserId(input.userId),
        rating,
        comment,
    };
}

/** The display name, e.g. "Student #4821". Built from the student number, so it is unique. The UUID is never shown. */
export function authorName(studentId: number): string {
    return `Student #${studentId}`;
}