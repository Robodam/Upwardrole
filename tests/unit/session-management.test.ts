import { describe, expect, it } from "vitest";
import {
  SESSION_TIMEOUT_SECONDS,
  SESSION_WARNING_SECONDS,
  computeExpiryIso,
  generateOpaqueSessionToken,
  hashSessionToken,
  isSessionExpired,
  timingSafeHashEquals,
} from "@/lib/auth/session-crypto";

describe("Server-managed session crypto & timeout helpers", () => {
  it("enforces exact 10-minute inactivity timeout and 9-minute warning threshold", () => {
    expect(SESSION_TIMEOUT_SECONDS).toBe(600);
    expect(SESSION_WARNING_SECONDS).toBe(540);
  });

  it("generates unique high-entropy opaque tokens and deterministic SHA-256 hashes", () => {
    const t1 = generateOpaqueSessionToken();
    const t2 = generateOpaqueSessionToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);

    const h1 = hashSessionToken(t1);
    const h1Again = hashSessionToken(t1);
    const h2 = hashSessionToken(t2);

    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(t1);
    expect(timingSafeHashEquals(h1, h1Again)).toBe(true);
    expect(timingSafeHashEquals(h1, h2)).toBe(false);
    expect(timingSafeHashEquals(h1, "short")).toBe(false);
  });

  it("computes expiry timestamps and detects expired or revoked sessions accurately", () => {
    const now = 1_700_000_000_000;
    const expiresIso = computeExpiryIso(now);
    expect(new Date(expiresIso).getTime() - now).toBe(600_000);

    // Active before expiry
    expect(isSessionExpired(expiresIso, null, now + 599_000)).toBe(false);
    // Expired right at 10 minutes
    expect(isSessionExpired(expiresIso, null, now + 600_000)).toBe(true);
    // Revoked session is always treated as invalid even before expiry
    expect(isSessionExpired(expiresIso, new Date(now + 10_000).toISOString(), now + 20_000)).toBe(true);
    // Missing/malformed expiry fails closed
    expect(isSessionExpired(null, null, now)).toBe(true);
    expect(isSessionExpired("not-a-date", null, now)).toBe(true);
  });
});
