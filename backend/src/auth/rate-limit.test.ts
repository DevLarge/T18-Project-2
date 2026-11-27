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

describe('createAttemptLimiter with very many keys', () => {
  it('drops expired keys when it is full, and keeps those still inside their window', () => {
    let time = 0;
    const limiter = createAttemptLimiter({ maxAttempts: 1, windowMs: 1000, now: () => time });
    limiter.recordFailure('old');
    time = 500;
    // Together with «old» this fills the limiter to its prune size of 10 000 keys.
    for (let i = 0; i < 9_999; i++) limiter.recordFailure(`user${i}`);

    time = 1000; // Only the window of «old» has passed.
    limiter.recordFailure('new');

    expect(limiter.isBlocked('user0')).toBe(true);
    expect(limiter.isBlocked('new')).toBe(true);
    // With the clock turned back, «old» would still be blocked if it had not been removed.
    time = 0;
    expect(limiter.isBlocked('old')).toBe(false);
  });
});
