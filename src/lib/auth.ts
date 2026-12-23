import crypto from "crypto";
import { cookies } from "next/headers";

const ADMIN_COOKIE = "xmas_admin_session";
const MEMBER_COOKIE = "xmas_member_session";

function getSecret(): string {
  return process.env.SESSION_SECRET || "xmas-gifting-dev-fallback-secret";
}

function signPayload(payload: string): string {
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  return Buffer.from(encoded, "base64url").toString("utf8");
}

export function createAdminSessionCookieValue(): string {
  return signPayload(JSON.stringify({ role: "admin", iat: Date.now() }));
}

export function createMemberSessionCookieValue(memberId: string, username: string): string {
  return signPayload(JSON.stringify({ role: "member", memberId, username, iat: Date.now() }));
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ADMIN_COOKIE)?.value;
  const payload = verifySignedToken(raw);
  if (!payload) return false;
  try {
    const parsed = JSON.parse(payload) as { role?: string };
    return parsed.role === "admin";
  } catch {
    return false;
  }
}

export async function getAuthenticatedMember(): Promise<{ memberId: string; username: string } | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(MEMBER_COOKIE)?.value;
  const payload = verifySignedToken(raw);
  if (!payload) return null;
  try {
    const parsed = JSON.parse(payload) as { role?: string; memberId?: string; username?: string };
    if (parsed.role === "member" && parsed.memberId && parsed.username) {
      return { memberId: parsed.memberId, username: parsed.username };
    }
    return null;
  } catch {
    return null;
  }
}

export function encodeMemberMagicToken(username: string, code: string): string {
  return Buffer.from(JSON.stringify({ u: username, c: code }), "utf8").toString("base64url");
}

export function decodeMemberMagicToken(token: string): { username: string; code: string } | null {
  try {
    // Support standard base64 or base64url
    const normalized = token.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = Buffer.from(normalized, "base64").toString("utf8");

    if (decoded.startsWith("{")) {
      const parsed = JSON.parse(decoded) as { u?: string; c?: string; username?: string; code?: string };
      const username = (parsed.u ?? parsed.username ?? "").trim();
      const code = (parsed.c ?? parsed.code ?? "").trim();
      if (username && code) return { username, code };
    }

    if (decoded.includes(":")) {
      const [u, c] = decoded.split(":");
      if (u && c) return { username: u.trim(), code: c.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export const COOKIE_NAMES = {
  ADMIN: ADMIN_COOKIE,
  MEMBER: MEMBER_COOKIE,
};
