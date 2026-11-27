// All SQL for users and sessions. The rest of the auth code only talks to the UserStore
// interface, so it can be tested with an in-memory store (src/test/memory-user-store.ts).
import type { Pool } from 'pg';

export interface UserRecord {
  id: number;
  username: string;
  passwordHash: string;
  createdAt: Date;
}

export interface UserStore {
  /** Returns null if the username is taken. */
  createUser(username: string, passwordHash: string): Promise<UserRecord | null>;
  findUserByUsername(username: string): Promise<UserRecord | null>;
  createSession(tokenHash: Buffer, userId: number, expiresAt: Date): Promise<void>;
  /** Only sessions that have not expired. */
  findUserBySession(tokenHash: Buffer): Promise<UserRecord | null>;
  deleteSession(tokenHash: Buffer): Promise<void>;
  /** Returns the number of sessions removed. */
  deleteExpiredSessions(): Promise<number>;
  /** Keeps the user's `keep` newest sessions (by created_at) and removes the rest. Returns how many were removed. */
  deleteOldestSessions(userId: number, keep: number): Promise<number>;
}

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  created_at: Date;
}

const toUser = (row: UserRow | undefined): UserRecord | null =>
  row
    ? {
        id: row.id,
        username: row.username,
        passwordHash: row.password_hash,
        createdAt: row.created_at,
      }
    : null;

export function createPgUserStore(pool: Pool): UserStore {
  return {
    async createUser(username, passwordHash) {
      // ON CONFLICT avoids a race where two people register the same name at the same time.
      const result = await pool.query<UserRow>(
        `INSERT INTO app_user (username, password_hash) VALUES ($1, $2)
                ON CONFLICT (username) DO NOTHING
                RETURNING *`,
        [username, passwordHash],
      );
      return toUser(result.rows[0]);
    },

    async findUserByUsername(username) {
      const result = await pool.query<UserRow>('SELECT * FROM app_user WHERE username = $1', [
        username,
      ]);
      return toUser(result.rows[0]);
    },

    async createSession(tokenHash, userId, expiresAt) {
      await pool.query(
        'INSERT INTO user_session (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
        [tokenHash, userId, expiresAt],
      );
    },

    async findUserBySession(tokenHash) {
      const result = await pool.query<UserRow>(
        `SELECT app_user.*
                FROM user_session
                JOIN app_user ON app_user.id = user_session.user_id
                WHERE user_session.token_hash = $1 AND user_session.expires_at > now()`,
        [tokenHash],
      );
      return toUser(result.rows[0]);
    },

    async deleteSession(tokenHash) {
      await pool.query('DELETE FROM user_session WHERE token_hash = $1', [tokenHash]);
    },

    async deleteExpiredSessions() {
      const result = await pool.query('DELETE FROM user_session WHERE expires_at <= now()');
      return result.rowCount ?? 0;
    },

    async deleteOldestSessions(userId, keep) {
      // Newest by created_at, not by expires_at: an older session can expire later than a new one
      // (for example one made before demo sessions were shortened), and the new one must stay.
      // Uses the index on user_id. Ties are broken by token_hash, so the result is the same each time.
      const result = await pool.query(
        `DELETE FROM user_session
                WHERE token_hash IN (
                    SELECT token_hash FROM user_session
                    WHERE user_id = $1
                    ORDER BY created_at DESC, token_hash
                    OFFSET $2)`,
        [userId, keep],
      );
      return result.rowCount ?? 0;
    },
  };
}
