// Counts failed attempts per key (here: username) in a fixed time window.
// Kept in memory: enough for one backend process. Move to the database or Redis
// if the backend ever runs as several processes.

export interface AttemptLimiterOptions {
    maxAttempts: number;
    windowMs: number;
    /** Can be replaced in tests. */
    now?: () => number;
}

export interface AttemptLimiter {
    isBlocked(key: string): boolean;
    recordFailure(key: string): void;
    reset(key: string): void;
}

/** Stops the map from growing without limit if someone tries many different usernames. */
const PRUNE_AT_SIZE = 10_000;

export function createAttemptLimiter({ maxAttempts, windowMs, now = Date.now }: AttemptLimiterOptions): AttemptLimiter {
    const attempts = new Map<string, { count: number; resetAt: number }>();

    function current(key: string) {
        const entry = attempts.get(key);
        if (entry && now() >= entry.resetAt) {
            attempts.delete(key);
            return undefined;
        }
        return entry;
    }

    function prune() {
        const time = now();
        for (const [key, entry] of attempts) if (time >= entry.resetAt) attempts.delete(key);
    }

    return {
        isBlocked: (key) => (current(key)?.count ?? 0) >= maxAttempts,

        recordFailure(key) {
            const entry = current(key);
            if (entry) {
                entry.count += 1;
                return;
            }
            if (attempts.size >= PRUNE_AT_SIZE) prune();
            attempts.set(key, { count: 1, resetAt: now() + windowMs });
        },

        reset: (key) => void attempts.delete(key),
    };
}
