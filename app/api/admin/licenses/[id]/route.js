import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";
import { requireAdminApi } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request, context) {
  if (!(await requireAdminApi())) return NextResponse.json({ ok: false, error: "Tidak diizinkan." }, { status: 401 });
  try {
    const { id } = await context.params;
    if (!/^\d{1,18}$/.test(String(id))) return NextResponse.json({ ok: false, error: "ID lisensi tidak valid." }, { status: 400 });
    const { action } = await request.json();
    await ensureSchema();
    const sql = db();
    let rows;
    if (action === "revoke") {
      rows = await sql`UPDATE webkey_licenses SET status = 'revoked', revoked_at = NOW(), updated_at = NOW() WHERE id = ${id} RETURNING id`;
    } else if (action === "activate") {
      rows = await sql`UPDATE webkey_licenses SET status = 'active', revoked_at = NULL, updated_at = NOW() WHERE id = ${id} RETURNING id`;
    } else if (action === "reset_devices") {
      rows = await sql`UPDATE webkey_licenses SET device_ids = ARRAY[]::TEXT[], device_names = '{}'::JSONB, updated_at = NOW() WHERE id = ${id} RETURNING id`;
    } else {
      return NextResponse.json({ ok: false, error: "Aksi tidak dikenal." }, { status: 400 });
    }
    if (!rows.length) return NextResponse.json({ ok: false, error: "Lisensi tidak ditemukan." }, { status: 404 });
    const message = action === "revoke" ? "Key berhasil dicabut." : action === "activate" ? "Key diaktifkan kembali." : "Daftar perangkat key berhasil direset.";
    return NextResponse.json({ ok: true, message });
  } catch {
    return NextResponse.json({ ok: false, error: "Gagal memperbarui lisensi." }, { status: 500 });
  }
}
