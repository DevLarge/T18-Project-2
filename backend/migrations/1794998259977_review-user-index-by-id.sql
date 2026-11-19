-- Up Migration

-- A user's reviews are now listed by id, newest first, so an edit does not move a review while
-- someone pages through the list. The index follows the new ORDER BY (user_id, id DESC).
DROP INDEX review_user_updated;
CREATE INDEX review_user_id ON review (user_id, id DESC);

-- Down Migration

DROP INDEX review_user_id;
CREATE INDEX review_user_updated ON review (user_id, updated_at DESC);
