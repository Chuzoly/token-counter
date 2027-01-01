-- Token Counter admin dashboard (TC-24). Additive only: new tables, no existing rows touched.
CREATE TABLE IF NOT EXISTS admin_otps (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_otps_email_created ON admin_otps (email, created_at DESC);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Per-visit detail (page, source, device, country). Recorded from 2027-01-01 onward.
CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  kind TEXT NOT NULL,            -- 'view' | 'ping' | 'download'
  path TEXT,
  referrer TEXT,
  source TEXT,
  device TEXT,
  country TEXT,
  button TEXT,
  created_at INTEGER NOT NULL,
  day_key TEXT NOT NULL          -- YYYY-MM-DD in Malaysia time (UTC+8)
);
CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events (created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_client ON analytics_events (client_id, created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_day ON analytics_events (day_key, kind);
