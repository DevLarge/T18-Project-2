-- Up Migration

-- Students who have written a review. The UUID comes from the browser until we have login.
-- The id is shown as "Student #<id>", so every student gets a unique name.
CREATE TABLE student (
    id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    uuid NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE review (
    id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wine_id    integer NOT NULL REFERENCES wine (id) ON DELETE CASCADE,
    student_id integer NOT NULL REFERENCES student (id) ON DELETE CASCADE,
    rating     smallint NOT NULL CHECK (rating BETWEEN 1 AND 6),   -- die roll
    comment    text CHECK (char_length(comment) <= 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (wine_id, student_id)                                   -- one review per student per wine
);

-- For "Nylig dømt": the newest reviews first.
CREATE INDEX review_created_at ON review (created_at DESC);

-- For a wine's reviews, newest first.
CREATE INDEX review_wine_updated ON review (wine_id, updated_at DESC);

-- Down Migration

DROP TABLE review;
DROP TABLE student;