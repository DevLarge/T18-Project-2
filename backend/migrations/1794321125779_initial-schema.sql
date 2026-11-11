-- Up Migration
-- Database schema for the X-Wines catalog. Safe to run more than once.

-- pg_trgm makes ILIKE '%text%' searches fast, also with many rows.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS wine (
    id              integer PRIMARY KEY,             -- X-Wines WineID
    name            text NOT NULL,
    type            text NOT NULL,                   -- Red, White, Rosé, Sparkling, Dessert, Dessert/Port
    elaborate       text,                            -- e.g. "Varietal/100%"
    grapes          text[] NOT NULL DEFAULT '{}',
    harmonize       text[] NOT NULL DEFAULT '{}',    -- food pairing
    abv             numeric(4, 1),                   -- alcohol %
    body            text,                            -- e.g. "Full-bodied"
    acidity         text,                            -- Low, Medium, High
    country_code    char(2),
    country         text,
    region_id       integer,
    region_name     text,
    winery_id       integer,
    winery_name     text,
    website         text,
    vintages        integer[] NOT NULL DEFAULT '{}', -- "N.V." (non-vintage) is left out
    search_text     text NOT NULL,                   -- lowercase name + winery + region + grapes
    community_avg   numeric(3, 2),                   -- average X-Wines rating
    community_count integer NOT NULL DEFAULT 0       -- number of X-Wines ratings
);

CREATE INDEX IF NOT EXISTS wine_search_text_trgm ON wine USING gin (search_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS wine_grapes ON wine USING gin (grapes);
CREATE INDEX IF NOT EXISTS wine_harmonize ON wine USING gin (harmonize);
CREATE INDEX IF NOT EXISTS wine_top_rated ON wine (community_avg DESC NULLS LAST, community_count DESC, id);
CREATE INDEX IF NOT EXISTS wine_type_country ON wine (type, country_code);

CREATE TABLE IF NOT EXISTS community_rating (
    id        integer PRIMARY KEY,                   -- X-Wines RatingID
    wine_id   integer NOT NULL REFERENCES wine (id) ON DELETE CASCADE,
    user_id   integer NOT NULL,
    vintage   integer,                               -- NULL for "N.V."
    rating    numeric(2, 1) NOT NULL CHECK (rating BETWEEN 1 AND 5),
    rated_at  timestamp NOT NULL
);

CREATE INDEX IF NOT EXISTS community_rating_wine ON community_rating (wine_id);
-- Down Migration
DROP TABLE IF EXISTS community_rating;
DROP TABLE IF EXISTS wine;