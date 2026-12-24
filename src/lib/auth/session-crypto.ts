import { createHash, randomBytes, timingSafeEqual } from "crypto";

export const SESSION_COOKIE_NAME = "ur_session";
export const SESSION_TIMEOUT_SECONDS = 600; // 10 minutes
export const SESSION_WARNING_SECONDS = 540; // 9 minutes (60s before expiry)
export const SESSION_PING_THROTTLE_MS = 60_000; // 1 min server ping throttle

/**
 * Generates an opaque 256-bit cryptographically random session token.
 * Raw tokens are sent ONLY in HttpOnly cookies and NEVER persisted in DB.
 */
export function generateOpaqueSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Hashes a raw opaque session token with SHA-256 for storage/lookup in Postgres.
 */
export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function timingSafeHashEquals(aHex: string, bHex: string): boolean {
  if (!aHex || !bHex || aHex.length !== bHex.length) return false;
  try {
    return timingSafeEqual(Buffer.from(aHex, "hex"), Buffer.from(bHex, "hex"));
  } catch {
    return false;
  }
}

export function computeExpiryIso(
  fromMs = Date.now(),
  ttlSeconds = SESSION_TIMEOUT_SECONDS
): string {
  return new Date(fromMs + ttlSeconds * 1000).toISOString();
}

export function isSessionExpired(
  expiresAtIso: string | null | undefined,
  revokedAtIso: string | null | undefined,
  nowMs = Date.now()
): boolean {
  if (revokedAtIso) return true;
  if (!expiresAtIso) return true;
  const expiresMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expiresMs)) return true;
  return expiresMs <= nowMs;
}
