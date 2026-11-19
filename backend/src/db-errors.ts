// Recognises PostgreSQL errors by code and constraint name, so a resolver can turn them into
// errors the frontend understands. Codes: https://www.postgresql.org/docs/current/errcodes-appendix.html

const FOREIGN_KEY_VIOLATION = '23503';

interface PgError {
    code?: unknown;
    constraint?: unknown;
}

/**
 * True when `error` is a foreign key violation on the named constraint, for example
 * `review_wine_id_fkey` when the wine does not exist. The name tells which reference failed,
 * since one table can have several.
 */
export function isForeignKeyViolation(error: unknown, constraint: string): boolean {
    const pgError = error as PgError | null;
    return pgError?.code === FOREIGN_KEY_VIOLATION && pgError.constraint === constraint;
}
