CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'free',
  plan_expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS previews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  upload_id TEXT REFERENCES uploads(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','succeeded','failed','cancelled')),
  progress INTEGER NOT NULL DEFAULT 0,
  provider TEXT NOT NULL,
  provider_task_id TEXT,
  input_json TEXT NOT NULL,
  result_json TEXT,
  error TEXT,
  saved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_previews_user ON previews(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_previews_status ON previews(status, created_at);

-- Monthly counters for quota. Incremented on create; refunded only when the job is cancelled while
-- queued or when the provider fails. Deleting a preview never reduces usage.
CREATE TABLE IF NOT EXISTS usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  previews INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period)
);

-- Photo recognition results. Failed attempts are stored too, because each one calls the model.
CREATE TABLE IF NOT EXISTS recognitions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  upload_id TEXT REFERENCES uploads(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('succeeded','failed')),
  provider TEXT NOT NULL,
  result_json TEXT,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recognitions_user ON recognitions(user_id, created_at);

-- Production brief for a preview: the LLM plan and the reference stills (stored as files under
-- data/uploads/refs). Written by the planning stage before the video job is submitted to the provider.
CREATE TABLE IF NOT EXISTS preview_plans (
  preview_id TEXT PRIMARY KEY REFERENCES previews(id) ON DELETE CASCADE,
  plan_json TEXT NOT NULL,
  reference_files TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Fridge inventory. Items are created only after the user confirms a scan, because vision output can be wrong.
-- added_at is when the item went into the fridge; days stored = now - added_at.
-- expires_on is the estimated date the item should be used by (set from the shelf-life table on creation).
CREATE TABLE IF NOT EXISTS fridge_scans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  upload_id TEXT REFERENCES uploads(id) ON DELETE SET NULL,
  status TEXT NOT NULL CHECK (status IN ('succeeded','failed')),
  result_json TEXT,
  error TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fridge_scans_user ON fridge_scans(user_id, created_at);

CREATE TABLE IF NOT EXISTS fridge_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scan_id TEXT REFERENCES fridge_scans(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  quantity TEXT,
  added_at TEXT NOT NULL,
  expires_on TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fridge_items_user ON fridge_items(user_id, used_at, expires_on);

-- Monthly counter for fridge scans (vision calls cost money, so they are quota-limited like recognitions).
CREATE TABLE IF NOT EXISTS fridge_usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  scans INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period)
);

-- One-time recovery codes. Only the SHA-256 hash is stored. A user can generate a new code from any
-- signed-in device; using a code creates a fresh session on another device (see AuthService).
CREATE TABLE IF NOT EXISTS recovery_codes (
  code_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_recovery_codes_user ON recovery_codes(user_id);

-- Store subscriptions (Apple StoreKit 2). One row per transaction; renewals add rows with the same
-- original_transaction_id. The user's plan is derived from the latest unrevoked expiry (see BillingService).
CREATE TABLE IF NOT EXISTS subscriptions (
  transaction_id TEXT PRIMARY KEY,
  original_transaction_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  environment TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_original ON subscriptions(original_transaction_id);
