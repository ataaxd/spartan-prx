import { NextResponse } from "next/server";
import { createAdminSession, safeStringEqual } from "@/lib/security";
import { ADMIN_COOKIE } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const { password } = await request.json();
    const expected = process.env.ADMIN_PASSWORD || "";
    if (expected.length < 12 || !safeStringEqual(password, expected)) {
      return NextResponse.json({ ok: false, error: "Password administrator tidak benar." }, { status: 401 });
    }
    const token = createAdminSession();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 12 * 60 * 60,
    });
    return response;
  } catch {
    return NextResponse.json({ ok: false, error: "Konfigurasi login belum lengkap atau permintaan tidak valid." }, { status: 500 });
  }
}
