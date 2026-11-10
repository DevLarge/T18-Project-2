-- Up Migration

-- Student reviews. A user is an anonymous ID stored in the browser until we have login.
CREATE TABLE review (
    id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wine_id    integer NOT NULL REFERENCES wine (id) ON DELETE CASCADE,
    user_id    uuid NOT NULL,
    rating     smallint NOT NULL CHECK (rating BETWEEN 1 AND 6),   -- die roll
    comment    text CHECK (char_length(comment) <= 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (wine_id, user_id)                                      -- one review per user per wine
);

-- For "Nylig dømt": the newest reviews first.
CREATE INDEX review_created_at ON review (created_at DESC);

-- Down Migration

DROP TABLE review;