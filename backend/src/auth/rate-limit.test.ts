import { describe, expect, it } from 'vitest';
import { createAttemptLimiter } from './rate-limit';

function setup() {
    let time = 0;
    const limiter = createAttemptLimiter({ maxAttempts: 3, windowMs: 1000, now: () => time });
    return { limiter, advance: (ms: number) => (time += ms) };
}

describe('createAttemptLimiter', () => {
    it('blocks a key after too many failures', () => {
        const { limiter } = setup();
        limiter.recordFailure('ola');
        limiter.recordFailure('ola');
        expect(limiter.isBlocked('ola')).toBe(false);
        limiter.recordFailure('ola');
        expect(limiter.isBlocked('ola')).toBe(true);
    });

    it('counts each key on its own', () => {
        const { limiter } = setup();
        for (let i = 0; i < 3; i++) limiter.recordFailure('ola');
        expect(limiter.isBlocked('kari')).toBe(false);
    });

    it('lets the key in again when the window has passed', () => {
        const { limiter, advance } = setup();
        for (let i = 0; i < 3; i++) limiter.recordFailure('ola');
        advance(1000);
        expect(limiter.isBlocked('ola')).toBe(false);
    });

    it('starts over after reset', () => {
        const { limiter } = setup();
        for (let i = 0; i < 3; i++) limiter.recordFailure('ola');
        limiter.reset('ola');
        expect(limiter.isBlocked('ola')).toBe(false);
    });
});
