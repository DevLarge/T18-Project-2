-- Up Migration

-- «Best vurdert» now puts wines with at least 50 ratings first (TOP_RATED_MIN_COUNT in
-- src/wine-query.ts). The index follows the new ORDER BY exactly, so PostgreSQL reads the first
-- page straight from the index instead of sorting every wine. Keep the number the same as in the code.
DROP INDEX IF EXISTS wine_top_rated;
CREATE INDEX wine_top_rated
ON wine ((community_count >= 50) DESC, community_avg DESC NULLS LAST, community_count DESC, id);

-- Down Migration

DROP INDEX IF EXISTS wine_top_rated;
CREATE INDEX wine_top_rated ON wine (community_avg DESC NULLS LAST, community_count DESC, id);