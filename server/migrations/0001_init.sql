-- Accounts and events kept on the server. An event's content (the same
-- bundle as "export event": stations, their settings and pictures) is a file
-- in R2 at events/<id>.json; this table says whose it is and which version.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT,
  name TEXT,
  picture TEXT,
  role TEXT NOT NULL DEFAULT 'member', -- member | admin
  blocked INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  seen INTEGER
);

-- Signed-in browsers: the hash of each session's token, never the token.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  version INTEGER NOT NULL,
  size INTEGER NOT NULL,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX events_owner ON events(owner_id);
