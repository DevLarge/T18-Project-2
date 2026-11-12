-- Up Migration

-- Registered users. "user" is a reserved word in PostgreSQL, so the table is called app_user.
-- Other tables refer to the generated id, never to the username, so a username can be changed
-- later without touching reviews, favourites or follows.
CREATE TABLE app_user (
    id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- Stored in lowercase. Same rule as USERNAME_PATTERN in backend/src/auth/credentials.ts.
    username      text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,30}$'),
    -- scrypt hash with salt and parameters, see backend/src/auth/password.ts. Never the password.
    password_hash text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- One row per logged-in browser. Only the SHA-256 hash of the cookie token is stored,
-- so someone who reads the database still cannot log in as a user.
CREATE TABLE user_session (
    token_hash bytea PRIMARY KEY,
    user_id    integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

-- For "log out everywhere" and for deleting a user's sessions.
CREATE INDEX user_session_user ON user_session (user_id);

-- For removing expired sessions.
CREATE INDEX user_session_expires ON user_session (expires_at);

-- Down Migration

DROP TABLE user_session;
DROP TABLE app_user;