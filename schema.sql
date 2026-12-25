-- Optional manual migration. The app also creates this table automatically.
CREATE TABLE IF NOT EXISTS webkey_licenses (
  id BIGSERIAL PRIMARY KEY,
  key_hash CHAR(64) NOT NULL UNIQUE,
  key_prefix VARCHAR(16) NOT NULL,
  label VARCHAR(80) NOT NULL DEFAULT '',
  plan VARCHAR(24) NOT NULL DEFAULT 'basic',
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  max_devices INTEGER NOT NULL DEFAULT 1 CHECK (max_devices BETWEEN 1 AND 50),
  expires_at TIMESTAMPTZ NULL,
  device_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  device_names JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ NULL,
  last_verified_at TIMESTAMPTZ NULL
);
CREATE INDEX IF NOT EXISTS webkey_licenses_status_idx ON webkey_licenses(status);
CREATE INDEX IF NOT EXISTS webkey_licenses_created_idx ON webkey_licenses(created_at DESC);
