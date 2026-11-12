-- Up Migration

-- Student reviews use half stars from 0.5 to 5, the same steps as the X-Wines ratings.
ALTER TABLE review DROP CONSTRAINT review_rating_check;
ALTER TABLE review ALTER COLUMN rating TYPE numeric(2, 1);
ALTER TABLE review ADD CONSTRAINT review_rating_check
    CHECK (rating BETWEEN 0.5 AND 5 AND rating * 2 = round(rating * 2));

-- Down Migration

ALTER TABLE review DROP CONSTRAINT review_rating_check;
ALTER TABLE review ALTER COLUMN rating TYPE smallint USING round(rating);
ALTER TABLE review ADD CONSTRAINT review_rating_check CHECK (rating BETWEEN 1 AND 5);