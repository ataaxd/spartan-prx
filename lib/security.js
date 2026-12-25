import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export function hashLicenseKey(key) {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export function createLicenseKey() {
  // Format is accepted by the bot's webkey.py validator: A-Z, 0-9 and hyphens.
  return `PRX-${randomBytes(16).toString("hex").toUpperCase()}`;
}

export function safeStringEqual(a, b) {
  const left = Buffer.from(String(a ?? ""), "utf8");
  const right = Buffer.from(String(b ?? ""), "utf8");
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET || "";
  if (secret.length < 48) throw new Error("SESSION_SECRET harus berupa rahasia acak minimal 48 karakter.");
  return secret;
}

export function createAdminSession() {
  const payload = Buffer.from(JSON.stringify({
    role: "admin",
    exp: Date.now() + 12 * 60 * 60 * 1000,
    nonce: randomBytes(12).toString("hex"),
  })).toString("base64url");
  const signature = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyAdminSession(token) {
  try {
    if (typeof token !== "string") return false;
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payload, signature] = parts;
    const expected = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
    if (!safeStringEqual(signature, expected)) return false;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data?.role === "admin" && Number.isFinite(data.exp) && data.exp > Date.now();
  } catch {
    return false;
  }
}
