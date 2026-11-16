-- Up Migration

-- Reviews now belong to a user account. Reviews written before login keep their anonymous
-- student and are shown as "Anonym student". New reviews always get a user_id.
-- The student table is removed in a later migration, once nothing reads it.
ALTER TABLE review
    -- Deleting a user deletes their reviews. If account deletion is added, recalculate the
    -- rating stats for the affected wines afterwards (UPDATE_WINE_RATING_STATS in rating-stats.ts).
    ADD COLUMN user_id integer REFERENCES app_user (id) ON DELETE CASCADE,
    ALTER COLUMN student_id DROP NOT NULL,
    -- Every review has exactly one author: an account, or (old reviews) an anonymous student.
    ADD CONSTRAINT review_one_author CHECK (num_nonnulls(user_id, student_id) = 1),
    -- One review per user per wine, the same rule as for students.
    ADD CONSTRAINT review_wine_user_key UNIQUE (wine_id, user_id);

-- For the reviews on a user's profile, newest first.
CREATE INDEX review_user_updated ON review (user_id, updated_at DESC);

-- Down Migration

-- Reviews written with an account have no student, so they cannot be kept when going back.
-- The rating stats on the wine table are not recalculated here. Run the seed script again
-- (it ends with UPDATE_ALL_RATING_STATS) if the averages must be exact after going back.
DELETE FROM review WHERE user_id IS NOT NULL;
DROP INDEX review_user_updated;
ALTER TABLE review
    DROP CONSTRAINT review_wine_user_key,
    DROP CONSTRAINT review_one_author,
    ALTER COLUMN student_id SET NOT NULL,
    DROP COLUMN user_id;