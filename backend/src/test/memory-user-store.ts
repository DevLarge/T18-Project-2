// An in-memory UserStore for tests. Behaves like the PostgreSQL store: generated ids,
// unique usernames and expired sessions that are not found.
import type { UserRecord, UserStore } from '../auth/user-store';

export function createMemoryUserStore(now: () => Date = () => new Date()) {
  const users: UserRecord[] = [];
  const sessions = new Map<string, { userId: number; expiresAt: Date }>();
  let nextId = 1;

  const key = (tokenHash: Buffer) => tokenHash.toString('hex');

  const store: UserStore = {
    async createUser(username, passwordHash) {
      if (users.some((user) => user.username === username)) return null;
      const user = { id: nextId++, username, passwordHash, createdAt: now() };
      users.push(user);
      return user;
    },

    async findUserByUsername(username) {
      return users.find((user) => user.username === username) ?? null;
    },

    async createSession(tokenHash, userId, expiresAt) {
      sessions.set(key(tokenHash), { userId, expiresAt });
    },

    async findUserBySession(tokenHash) {
      const session = sessions.get(key(tokenHash));
      if (!session || session.expiresAt <= now()) return null;
      return users.find((user) => user.id === session.userId) ?? null;
    },

    async deleteSession(tokenHash) {
      sessions.delete(key(tokenHash));
    },

    async deleteExpiredSessions() {
      let removed = 0;
      for (const [id, session] of sessions) {
        if (session.expiresAt <= now()) {
          sessions.delete(id);
          removed += 1;
        }
      }
      return removed;
    },

    async deleteOldestSessions(userId, keep) {
      // A Map keeps the order sessions were added in, so the newest are last, like created_at.
      const own = [...sessions].filter(([, session]) => session.userId === userId).reverse();
      for (const [id] of own.slice(keep)) sessions.delete(id);
      return Math.max(own.length - keep, 0);
    },
  };

  // users and sessions are exposed so tests can check what was stored.
  return { store, users, sessions };
}
