-- Runs of a game: a live game an organiser starts and watches, or a
-- long-lived one left up for anyone passing by. Teams (or single players)
-- join from the phone game; the server keeps when each station opened and was
-- solved, by its own clock. It never sees answers: the phone reports, the
-- organisers watch.

CREATE TABLE runs (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,           -- the phone game's id (event.play.id)
  event_id TEXT NOT NULL,
  started_by TEXT NOT NULL,
  kind TEXT NOT NULL,              -- live | open (long-lived, anyone)
  title TEXT NOT NULL DEFAULT '',
  stations INTEGER NOT NULL,
  state TEXT NOT NULL,             -- on | paused | over
  created INTEGER NOT NULL,
  ends INTEGER,                    -- it closes by itself then (null: when ended)
  ended INTEGER,
  codes TEXT NOT NULL DEFAULT '{}',   -- organiser release codes by station; a phone gets one only once it's opened
  opened TEXT NOT NULL DEFAULT '[]',  -- stations the organisers opened for everyone
  message TEXT NOT NULL DEFAULT '',
  message_at INTEGER
);
CREATE INDEX runs_game ON runs(game_id, created);
CREATE INDEX runs_event ON runs(event_id, created);

CREATE TABLE run_teams (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL,          -- the phone's secret, so only it reports for the team
  joined INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  progress TEXT NOT NULL DEFAULT '{}', -- { station: { o: opened, s: solved, h: hints } }
  done INTEGER                     -- when the last station was solved
);
CREATE INDEX run_teams_run ON run_teams(run_id, joined);

-- "Report a problem" from a player: a poster gone, a place out of reach.
CREATE TABLE run_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  team_id TEXT,
  station INTEGER NOT NULL,
  text TEXT NOT NULL,
  created INTEGER NOT NULL,
  handled INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX run_reports_run ON run_reports(run_id, created);
