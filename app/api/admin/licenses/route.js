import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
import { requireAdminApi } from "@/lib/admin-auth";
import { createLicenseKey, hashLicenseKey } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireAdminApi())) return NextResponse.json({ ok: false, error: "Tidak diizinkan." }, { status: 401 });
  try {
    await ensureSchema();
    const sql = db();
    const rows = await sql`
      SELECT id, key_prefix, label, plan, status, max_devices,
             cardinality(device_ids)::int AS device_count,
             expires_at, created_at
      FROM webkey_licenses
      ORDER BY created_at DESC
      LIMIT 500
    `;
    const licenses = rows.map((row) => ({
      id: String(row.id), keyPrefix: row.key_prefix, label: row.label,
      plan: row.plan, status: row.status, maxDevices: row.max_devices,
      deviceCount: row.device_count, expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
      createdAt: new Date(row.created_at).toISOString(),
    }));
    return NextResponse.json({ ok: true, licenses }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Gagal membaca database lisensi. Periksa koneksi DATABASE_URL." }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAdminApi())) return NextResponse.json({ ok: false, error: "Tidak diizinkan." }, { status: 401 });
  try {
    const body = await request.json();
    const label = typeof body.label === "string" ? body.label.trim().slice(0, 80) : "";
    const plan = typeof body.plan === "string" ? body.plan.toLowerCase() : "basic";
    const maxDevices = Number(body.maxDevices ?? 1);
    const rawExpiry = typeof body.expiresAt === "string" ? body.expiresAt.trim() : "";
    const expiresAt = rawExpiry ? new Date(rawExpiry) : null;
    if (!label) return NextResponse.json({ ok: false, error: "Nama pengguna/catatan wajib diisi." }, { status: 400 });
    if (!["basic", "plus", "pro"].includes(plan)) return NextResponse.json({ ok: false, error: "Paket tidak valid." }, { status: 400 });
    if (!Number.isInteger(maxDevices) || maxDevices < 1 || maxDevices > 50) return NextResponse.json({ ok: false, error: "Batas perangkat harus 1 sampai 50." }, { status: 400 });
    if (rawExpiry && (!expiresAt || Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now())) {
      return NextResponse.json({ ok: false, error: "Tanggal kedaluwarsa harus berada di masa depan." }, { status: 400 });
    }

    await ensureSchema();
    const key = createLicenseKey();
    const keyHash = hashLicenseKey(key);
    const keyPrefix = key.slice(0, 8);
    const sql = db();
    await sql`
      INSERT INTO webkey_licenses (key_hash, key_prefix, label, plan, max_devices, expires_at)
      VALUES (${keyHash}, ${keyPrefix}, ${label}, ${plan}, ${maxDevices}, ${expiresAt ? expiresAt.toISOString() : null})
    `;
    // The plaintext key is returned only once. Only its SHA-256 hash is stored.
    return NextResponse.json({ ok: true, key }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Gagal membuat key. Periksa koneksi database dan coba lagi." }, { status: 500 });
  }
}
