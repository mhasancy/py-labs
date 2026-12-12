-- 0041_ai_hints.sql (improvement guide WI-14: free AI hints in the Lab)
--
-- Existing migrations are immutable; apply after 0040. Expand only: older
-- code ignores both tables.
--
-- ai_neuron_budget: one row per UTC day. Every Workers AI call first reserves
-- its worst-case neuron cost here with one conditional UPSERT that refuses to
-- pass the day's cap (AI_DAILY_NEURON_CAP), so the free daily allowance of
-- Workers AI is never passed and nothing is ever billed. Reserved neurons are
-- never given back. Old days are pruned by the hourly maintenance job.
--
-- ai_hint_cache: a written hint for one (model, exercise, normalized code,
-- error kind), keyed by the sha256 of those four. No user id is stored. Rows
-- older than 30 days are deleted by the hourly maintenance job.
CREATE TABLE IF NOT EXISTS ai_neuron_budget (
  day TEXT PRIMARY KEY,
  reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  calls INTEGER NOT NULL DEFAULT 0 CHECK (calls >= 0)
);

CREATE TABLE IF NOT EXISTS ai_hint_cache (
  key TEXT PRIMARY KEY,
  hint TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS ai_hint_cache_created ON ai_hint_cache(created_at);
