import { NextResponse } from "next/server";
import { db, ensureSchema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSchema();
    const sql = db();
    await sql`SELECT 1`;
    return NextResponse.json({ ok: true, service: "prsocial-webkey" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, service: "prsocial-webkey" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
