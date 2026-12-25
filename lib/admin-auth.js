import { cookies } from "next/headers";
import { verifyAdminSession } from "@/lib/security";

export const ADMIN_COOKIE = "prsocial_webkey_admin";

export async function isAdminAuthenticated() {
  const jar = await cookies();
  return verifyAdminSession(jar.get(ADMIN_COOKIE)?.value);
}

export async function requireAdminApi() {
  return isAdminAuthenticated();
}
