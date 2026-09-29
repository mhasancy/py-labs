CREATE TABLE IF NOT EXISTS req_log (
  ts INTEGER NOT NULL, outcome TEXT, method TEXT, path TEXT,
  status INTEGER, cpu_ms INTEGER, wall_ms INTEGER, error TEXT
);
CREATE INDEX IF NOT EXISTS req_log_ts ON req_log(ts);
CREATE INDEX IF NOT EXISTS req_log_outcome ON req_log(outcome, ts);
