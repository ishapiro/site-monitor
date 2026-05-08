CREATE TABLE IF NOT EXISTS sites (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  url  TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id     INTEGER NOT NULL REFERENCES sites(id),
  checked_at  INTEGER NOT NULL,
  is_up       INTEGER NOT NULL,
  response_ms INTEGER,
  status_code INTEGER
);

CREATE INDEX IF NOT EXISTS checks_site_time ON checks(site_id, checked_at DESC);
