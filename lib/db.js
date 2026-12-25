import { neon } from "@neondatabase/serverless";

let schemaPromise;
let sqlClient;

export function db() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL belum diatur. Hubungkan database Neon ke project Vercel.");
  }
  if (!sqlClient) sqlClient = neon(process.env.DATABASE_URL);
  return sqlClient;
}

export async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = db();
      await sql`
        CREATE TABLE IF NOT EXISTS webkey_licenses (
          id BIGSERIAL PRIMARY KEY,
          key_hash CHAR(64) NOT NULL UNIQUE,
          key_prefix VARCHAR(16) NOT NULL,
          label VARCHAR(80) NOT NULL DEFAULT '',
          plan VARCHAR(24) NOT NULL DEFAULT 'basic',
          status VARCHAR(16) NOT NULL DEFAULT 'active'
            CHECK (status IN ('active', 'revoked')),
          max_devices INTEGER NOT NULL DEFAULT 1
            CHECK (max_devices BETWEEN 1 AND 50),
          expires_at TIMESTAMPTZ NULL,
          device_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
          device_names JSONB NOT NULL DEFAULT '{}'::JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          revoked_at TIMESTAMPTZ NULL,
          last_verified_at TIMESTAMPTZ NULL
        )
      `;
      // Backward-compatible additions for a table created by an earlier build.
      // CREATE TABLE IF NOT EXISTS does not add columns to an existing table.
      await sql`ALTER TABLE webkey_licenses ADD COLUMN IF NOT EXISTS device_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]`;
      await sql`ALTER TABLE webkey_licenses ADD COLUMN IF NOT EXISTS device_names JSONB NOT NULL DEFAULT '{}'::JSONB`;
      await sql`ALTER TABLE webkey_licenses ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ NULL`;
      await sql`ALTER TABLE webkey_licenses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;
      await sql`CREATE INDEX IF NOT EXISTS webkey_licenses_status_idx ON webkey_licenses(status)`;
      await sql`CREATE INDEX IF NOT EXISTS webkey_licenses_created_idx ON webkey_licenses(created_at DESC)`;
    })().catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  await schemaPromise;
}
