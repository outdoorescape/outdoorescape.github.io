-- Publishing by members who may not publish on their own: what they send
-- waits here until an admin approves it (and the server publishes it) or
-- turns it down. The game's files wait in R2 at requests/<id>.json.

CREATE TABLE publish_requests (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  event_id TEXT,
  replaces TEXT,                          -- the game's old address, taken down once approved
  title TEXT NOT NULL,
  entry TEXT NOT NULL,                    -- its line in games.json (JSON)
  size INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'waiting',  -- waiting | approved | rejected | withdrawn
  note TEXT,                              -- the admin's word to the member
  created INTEGER NOT NULL,
  decided INTEGER,
  decided_by TEXT REFERENCES users(id)
);
CREATE INDEX publish_requests_state ON publish_requests(state, created);
CREATE INDEX publish_requests_user ON publish_requests(user_id, created);
