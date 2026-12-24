import { describe, expect, it } from "vitest";
import {
  generateNumericOtp,
  generateRecoveryCodes,
  hashSecret,
  maskEmail,
  normalizeRecoveryCode,
  signMfaCookiePayload,
  verifyMfaCookiePayload,
  verifySecretHash,
} from "@/lib/security/mfa-crypto";

const TEST_SECRET = "unit-test-mfa-secret-key-minimum-32-chars";

describe("MFA crypto helpers", () => {
  it("generates 6-digit numeric OTP codes", () => {
    const code = generateNumericOtp(6);
    expect(code).toMatch(/^\d{6}$/);
  });

  it("hashes and verifies OTP codes using constant-time comparison", () => {
    const hash = hashSecret("482910", TEST_SECRET);
    expect(hash).not.toBe("482910");
    expect(verifySecretHash("482910", hash, TEST_SECRET)).toBe(true);
    expect(verifySecretHash("482911", hash, TEST_SECRET)).toBe(false);
    expect(verifySecretHash("482910", hash, "different-secret-key-12345678901234")).toBe(false);
  });

  it("generates unique recovery codes and normalizes input", () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    expect(codes[0]).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const norm = normalizeRecoveryCode(codes[0]!.toLowerCase().replace("-", " "));
    const hash = hashSecret(norm, TEST_SECRET);
    expect(verifySecretHash(normalizeRecoveryCode(codes[0]!), hash, TEST_SECRET)).toBe(true);
  });

  it("signs and verifies MFA session cookies and rejects tampering or wrong user", () => {
    const exp = Math.floor(Date.now() / 1000) + 300;
    const token = signMfaCookiePayload(
      { uid: "user-123", method: "totp", exp },
      TEST_SECRET
    );
    expect(verifyMfaCookiePayload(token, "user-123", TEST_SECRET)?.method).toBe("totp");
    expect(verifyMfaCookiePayload(token, "other-user", TEST_SECRET)).toBeNull();
    expect(verifyMfaCookiePayload(`${token}x`, "user-123", TEST_SECRET)).toBeNull();

    const expiredToken = signMfaCookiePayload(
      { uid: "user-123", method: "email", exp: Math.floor(Date.now() / 1000) - 10 },
      TEST_SECRET
    );
    expect(verifyMfaCookiePayload(expiredToken, "user-123", TEST_SECRET)).toBeNull();
  });

  it("masks email addresses safely", () => {
    expect(maskEmail("alex.morgan@example.com")).toBe("al***@example.com");
  });
});
