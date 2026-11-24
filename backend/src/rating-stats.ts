// The average and count stored on the wine table include every rating: from the X-Wines
// community and from our students. They are stored on the wine, so sorting and filtering by
// rating never has to count all the ratings.

const ALL_RATINGS = `
    SELECT wine_id, rating FROM community_rating
    UNION ALL
    SELECT wine_id, rating FROM review
`;

/** Recalculates the average and count for every wine. Used after an import. */
export const UPDATE_ALL_RATING_STATS = `
    UPDATE wine SET
        community_avg = stats.avg_rating,
        community_count = stats.rating_count
    FROM (
        SELECT wine_id, round(avg(rating), 2) AS avg_rating, count(*) AS rating_count
        FROM (${ALL_RATINGS}) AS all_ratings
        GROUP BY wine_id
    ) AS stats
    WHERE wine.id = stats.wine_id
`;

/**
 * Recalculates the average and count for one wine ($1). Used after a review is saved or deleted.
 * Without ratings, the average becomes null and the count 0.
 */
export const UPDATE_WINE_RATING_STATS = `
    UPDATE wine SET
        community_avg = stats.avg_rating,
        community_count = stats.rating_count
    FROM (
        SELECT round(avg(rating), 2) AS avg_rating, count(*) AS rating_count
        FROM (${ALL_RATINGS}) AS all_ratings
        WHERE wine_id = $1
    ) AS stats
    WHERE wine.id = $1
`;
