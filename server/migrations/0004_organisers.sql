-- Co-organisers: the owner of an event invites people by email. An invite
-- waits until someone signs in with that email and accepts it; from then on
-- they open, change and publish the event too (only the owner invites,
-- removes people or deletes it).

CREATE TABLE event_organisers (
  event_id TEXT NOT NULL,
  email TEXT NOT NULL,          -- as invited, in lower case
  user_id TEXT,                 -- who accepted (null while it waits)
  invited_by TEXT NOT NULL,
  created INTEGER NOT NULL,
  accepted INTEGER,
  PRIMARY KEY (event_id, email)
);
CREATE INDEX event_organisers_email ON event_organisers(email);
CREATE INDEX event_organisers_user ON event_organisers(user_id);

-- Who saved each event's current version.
ALTER TABLE events ADD COLUMN updated_by TEXT;

-- News in the studio: what a person has already seen (decisions on their games).
ALTER TABLE users ADD COLUMN news_seen INTEGER NOT NULL DEFAULT 0;
