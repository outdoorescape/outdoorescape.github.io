-- Publishing through the server. Each game's address on the games site (its
-- folder, the "slug") belongs to whoever first published it there; only they
-- (or an admin) may publish to it again or take it down. Games published
-- before this, with a GitHub token, have no row: an admin claims them.

ALTER TABLE users ADD COLUMN can_publish INTEGER NOT NULL DEFAULT 0;

CREATE TABLE games (
  slug TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  event_id TEXT,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX games_owner ON games(owner_id);
