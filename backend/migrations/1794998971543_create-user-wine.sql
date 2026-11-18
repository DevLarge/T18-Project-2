-- Up Migration

-- A user's wine lists: favourites, «Vil prøve» and «Har prøvd». One row per wine per list.
-- All lists are public on the profile, so nothing here is secret.
CREATE TABLE user_wine (
    -- Used to sort a list (newest first) and as the page cursor, like review.id.
    -- An id never changes, so paging is stable while the list changes.
    id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      integer NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    wine_id      integer NOT NULL REFERENCES wine (id) ON DELETE CASCADE,
    -- Text with a CHECK instead of an enum type: a new list is one more value here, in a plain
    -- migration. The values are the GraphQL enum WineList, and must be changed together with it.
    list         text NOT NULL CHECK (list IN ('FAVOURITE', 'WANT_TO_TRY', 'TRIED')),
    added_at     timestamptz NOT NULL DEFAULT now(),
    -- 1-4 for the favourites chosen for the top of the profile, otherwise null.
    top_position smallint CHECK (top_position BETWEEN 1 AND 4),

    -- A wine is on each list at most once.
    CONSTRAINT user_wine_once UNIQUE (user_id, list, wine_id),
    -- Only favourites can be in the top 4. Removing a favourite removes it from the top 4 too.
    CONSTRAINT user_wine_top_only_favourites CHECK (top_position IS NULL OR list = 'FAVOURITE')
);

-- Each place in the top 4 holds one wine.
CREATE UNIQUE INDEX user_wine_top ON user_wine (user_id, top_position) WHERE top_position IS NOT NULL;

-- One list for a user, newest first, page by page (User.wines).
CREATE INDEX user_wine_list_newest ON user_wine (user_id, list, id DESC);

-- Which lists a page of wines is on for one user (Wine.myLists).
CREATE INDEX user_wine_user_wine ON user_wine (user_id, wine_id);

-- Down Migration

DROP TABLE user_wine;
