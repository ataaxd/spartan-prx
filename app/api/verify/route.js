import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
import { hashLicenseKey } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function denied(status, message) {
  return NextResponse.json({ ok: false, valid: false, status, message }, {
    status: 403,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, valid: false, status: "invalid" }, { status: 400 });
    }
    const key = typeof body.key === "string" ? body.key.trim().toUpperCase() : "";
    const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
    const deviceName = typeof body.deviceName === "string" ? body.deviceName.trim().slice(0, 100) : "Unknown device";
    const product = typeof body.product === "string" ? body.product.trim() : "";

    if (!/^[A-Z0-9-]{4,64}$/.test(key) || !deviceId || deviceId.length > 160 || !product) {
      return NextResponse.json({ ok: false, valid: false, status: "invalid", message: "Format permintaan tidak valid." }, { status: 400 });
    }
    // This deployment is intentionally scoped to the product integrated in the uploaded bot.
    if (product !== "prsocial-telegram-bot") return denied("revoked", "Lisensi tidak berlaku untuk produk ini.");

    await ensureSchema();
    const sql = db();
    const found = await sql`
      SELECT id, status, expires_at
      FROM webkey_licenses
      WHERE key_hash = ${hashLicenseKey(key)}
      LIMIT 1
    `;
    if (!found.length) {
      return NextResponse.json({ ok: false, valid: false, status: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    const license = found[0];
    if (license.status === "revoked") return denied("revoked", "Key telah dicabut.");
    if (license.expires_at && new Date(license.expires_at).getTime() <= Date.now()) return denied("expired", "Key telah kedaluwarsa.");

    // Atomic UPDATE serializes device registration on the license row. Concurrent
    // requests cannot register more distinct devices than max_devices.
    const registered = await sql`
      UPDATE webkey_licenses
      SET device_ids = CASE
            WHEN COALESCE(device_ids, ARRAY[]::TEXT[]) @> ARRAY[${deviceId}::text]
              THEN COALESCE(device_ids, ARRAY[]::TEXT[])
            WHEN cardinality(COALESCE(device_ids, ARRAY[]::TEXT[])) < max_devices
              THEN array_append(COALESCE(device_ids, ARRAY[]::TEXT[]), ${deviceId}::text)
            ELSE COALESCE(device_ids, ARRAY[]::TEXT[])
          END,
          device_names = CASE
            WHEN COALESCE(device_ids, ARRAY[]::TEXT[]) @> ARRAY[${deviceId}::text]
              OR cardinality(COALESCE(device_ids, ARRAY[]::TEXT[])) < max_devices
              THEN COALESCE(device_names, '{}'::JSONB)
                   || jsonb_build_object(${deviceId}::text, ${deviceName}::text)
            ELSE COALESCE(device_names, '{}'::JSONB)
          END,
          last_verified_at = NOW(),
          updated_at = NOW()
      WHERE id = ${license.id}
        AND status = 'active'
        AND (expires_at IS NULL OR expires_at > NOW())
      RETURNING expires_at, device_ids, max_devices
    `;

    if (!registered.length) {
      const fresh = await sql`SELECT status, expires_at FROM webkey_licenses WHERE id = ${license.id} LIMIT 1`;
      if (!fresh.length) return NextResponse.json({ ok: false, valid: false, status: "not_found" }, { status: 404 });
      if (fresh[0].status === "revoked") return denied("revoked", "Key telah dicabut.");
      return denied("expired", "Key telah kedaluwarsa.");
    }

    const row = registered[0];
    if (!row.device_ids.includes(deviceId)) return denied("active", "Batas perangkat key telah tercapai.");

    return NextResponse.json({
      ok: true,
      valid: true,
      status: "active",
      expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // Record a sanitized diagnostic in Vercel Function Logs. Never log the
    // request body, license key, device ID, or database connection string.
    const diagnosticId = Math.random().toString(36).slice(2, 10);
    console.error("[WebKey] /api/verify failed", {
      diagnosticId,
      name: error?.name || "Error",
      code: error?.code || error?.cause?.code || null,
      message: String(error?.message || "Unknown error").slice(0, 300),
    });
    return NextResponse.json(
      { ok: false, valid: false, status: "unavailable", diagnosticId },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
