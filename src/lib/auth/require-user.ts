import "server-only";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "@/lib/errors";
import {
  isMfaEnabledForUser,
  touchServerSession,
  validateCurrentServerSession,
} from "@/lib/auth/session";
import { hasValidMfaCookie } from "@/lib/security/mfa";

/**
 * Authenticates the caller via Supabase Auth AND enforces:
 * 1. Mandatory MFA verification whenever the user has enabled MFA.
 * 2. Active, non-expired, non-revoked server-managed `ur_session` (10-min inactivity).
 *
 * Pass `{ allowPendingMfa: true }` ONLY from MFA verification / status / logout endpoints.
 */
export async function requireUser(options?: {
  allowPendingMfa?: boolean;
  skipSessionCheck?: boolean;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new AppError(
      "UNAUTHORIZED",
      "Please sign in to continue.",
      401,
      { retryable: false }
    );
  }

  if (options?.skipSessionCheck) {
    return { supabase, user };
  }

  const [{ data: aal }, { data: factorsData }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);
  const hasVerifiedTotp = (factorsData?.totp ?? []).some(
    (f) => f.status === "verified"
  );

  // If route allows pending MFA (e.g. /mfa-verify endpoints), return user immediately.
  if (options?.allowPendingMfa) {
    return { supabase, user };
  }

  // Enforce MFA first — no protected API route can be bypassed directly.
  const mfaEnabled = await isMfaEnabledForUser(user.id, hasVerifiedTotp);
  const mfaCookieOk = mfaEnabled ? await hasValidMfaCookie(user.id) : false;
  const mfaSatisfied = !mfaEnabled || mfaCookieOk || aal?.currentLevel === "aal2";

  if (!mfaSatisfied) {
    throw new AppError(
      "FORBIDDEN",
      "Multi-Factor Authentication verification is required to access this resource.",
      403,
      { retryable: false, details: { code: "MFA_REQUIRED" } }
    );
  }

  // Validate server-managed 10-minute inactivity session cookie against `user_sessions`.
  const sessionCheck = await validateCurrentServerSession(user.id, {
    requireMfa: true,
    hasVerifiedTotpFactor: hasVerifiedTotp,
  });

  if (sessionCheck.valid) {
    // Meaningful API requests slide the inactivity window if last update > 30s ago
    const lastMs = new Date(sessionCheck.session.last_activity_at).getTime();
    if (Date.now() - lastMs > 30_000) {
      await touchServerSession({
        sessionId: sessionCheck.session.id,
        rawToken: sessionCheck.rawToken,
        markMfaVerified: mfaEnabled && mfaSatisfied,
      }).catch(() => null);
    }
    return { supabase, user };
  }

  // If migration 0005 isn't applied yet, gracefully allow valid Supabase+MFA callers
  if (sessionCheck.reason === "table_missing") {
    return { supabase, user };
  }

  if (sessionCheck.reason === "mfa_required") {
    throw new AppError(
      "FORBIDDEN",
      "Multi-Factor Authentication verification is required.",
      403,
      { retryable: false, details: { code: "MFA_REQUIRED" } }
    );
  }

  throw new AppError(
    "UNAUTHORIZED",
    "Your session expired due to inactivity. Please sign in again.",
    401,
    { retryable: false, details: { code: "SESSION_EXPIRED" } }
  );
}
