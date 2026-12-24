import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  SESSION_COOKIE_NAME,
  SESSION_TIMEOUT_SECONDS,
  computeExpiryIso,
  generateOpaqueSessionToken,
  hashSessionToken,
  isSessionExpired,
} from "@/lib/auth/session-crypto";
import { MFA_COOKIE_NAME } from "@/lib/security/mfa";

export interface UserSessionRow {
  id: string;
  user_id: string;
  session_token_hash: string;
  mfa_verified: boolean;
  created_at: string;
  last_activity_at: string;
  expires_at: string;
  revoked_at: string | null;
}

export function getSessionCookieOptions(maxAge = SESSION_TIMEOUT_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export function attachSessionCookie(response: NextResponse, rawToken: string) {
  response.cookies.set(
    SESSION_COOKIE_NAME,
    rawToken,
    getSessionCookieOptions(SESSION_TIMEOUT_SECONDS)
  );
}

export function clearSessionCookiesOnResponse(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));
  response.cookies.set(MFA_COOKIE_NAME, "", getSessionCookieOptions(0));
}

export async function clearSessionCookies() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));
  cookieStore.set(MFA_COOKIE_NAME, "", getSessionCookieOptions(0));
}

/**
 * Checks whether the user currently has any MFA method enabled (both our
 * user_security_settings table and native Supabase verified TOTP factors).
 */
export async function isMfaEnabledForUser(
  userId: string,
  hasVerifiedTotpFactor = false
): Promise<boolean> {
  if (hasVerifiedTotpFactor) return true;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("user_security_settings")
      .select("mfa_enabled, totp_enabled, email_otp_enabled")
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data) return false;
    return Boolean(data.mfa_enabled || data.totp_enabled || data.email_otp_enabled);
  } catch {
    return false;
  }
}

/**
 * Creates a server-managed session record in `public.user_sessions` (storing
 * ONLY the SHA-256 hash of the opaque token) and sets the HttpOnly cookie.
 */
export async function createServerSession(params: {
  userId: string;
  mfaVerified: boolean;
  request?: Request;
  response?: NextResponse;
}): Promise<{
  session: UserSessionRow | null;
  rawToken: string;
  expiresAt: string;
  tableMissing?: boolean;
}> {
  const rawToken = generateOpaqueSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = computeExpiryIso(now.getTime(), SESSION_TIMEOUT_SECONDS);
  const forwarded = params.request?.headers.get("x-forwarded-for");
  const ipHint = forwarded ? forwarded.split(",")[0]?.trim().slice(0, 64) : null;
  const userAgent = params.request?.headers.get("user-agent")?.slice(0, 200) ?? null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("user_sessions")
    .insert({
      user_id: params.userId,
      session_token_hash: tokenHash,
      mfa_verified: params.mfaVerified,
      created_at: now.toISOString(),
      last_activity_at: now.toISOString(),
      expires_at: expiresAt,
      ip_hint: ipHint,
      user_agent: userAgent,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "42P01") {
      // Migration 0005 hasn't been applied yet — fail gracefully without breaking auth
      if (params.response) {
        attachSessionCookie(params.response, rawToken);
      } else {
        const cookieStore = await cookies();
        cookieStore.set(
          SESSION_COOKIE_NAME,
          rawToken,
          getSessionCookieOptions(SESSION_TIMEOUT_SECONDS)
        );
      }
      return { session: null, rawToken, expiresAt, tableMissing: true };
    }
    throw new Error(`Could not create session: ${error.message}`);
  }

  if (params.response) {
    attachSessionCookie(params.response, rawToken);
  } else {
    const cookieStore = await cookies();
    cookieStore.set(
      SESSION_COOKIE_NAME,
      rawToken,
      getSessionCookieOptions(SESSION_TIMEOUT_SECONDS)
    );
  }

  return { session: data as UserSessionRow, rawToken, expiresAt };
}

export type SessionValidationResult =
  | {
      valid: true;
      session: UserSessionRow;
      mfaRequired: false;
      rawToken: string;
    }
  | {
      valid: false;
      reason: "missing" | "expired" | "revoked" | "mfa_required" | "table_missing";
      session?: UserSessionRow;
    };

/**
 * Validates the current `ur_session` cookie against `public.user_sessions`.
 * Enforces: token hash match, not revoked, not expired (10-min inactivity),
 * owned by `userId`, and `mfa_verified === true` whenever MFA is enabled.
 */
export async function validateCurrentServerSession(
  userId: string,
  options?: { requireMfa?: boolean; hasVerifiedTotpFactor?: boolean }
): Promise<SessionValidationResult> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return { valid: false, reason: "missing" };
  }

  const tokenHash = hashSessionToken(rawToken);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("user_sessions")
    .select("*")
    .eq("session_token_hash", tokenHash)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    if (error.code === "42P01") {
      return { valid: false, reason: "table_missing" };
    }
    return { valid: false, reason: "missing" };
  }

  if (!data) {
    return { valid: false, reason: "missing" };
  }

  const session = data as UserSessionRow;
  if (session.revoked_at) {
    return { valid: false, reason: "revoked", session };
  }

  if (isSessionExpired(session.expires_at, session.revoked_at)) {
    // Proactively mark expired session as revoked so it can never be reused
    await admin
      .from("user_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", session.id)
      .is("revoked_at", null);
    return { valid: false, reason: "expired", session };
  }

  const shouldCheckMfa = options?.requireMfa ?? true;
  if (shouldCheckMfa && !session.mfa_verified) {
    const mfaEnabled = await isMfaEnabledForUser(
      userId,
      Boolean(options?.hasVerifiedTotpFactor)
    );
    if (mfaEnabled) {
      return { valid: false, reason: "mfa_required", session };
    }
  }

  return { valid: true, session, mfaRequired: false, rawToken };
}

/**
 * Slides the 10-minute inactivity window forward and refreshes the HttpOnly cookie.
 */
export async function touchServerSession(params: {
  sessionId: string;
  rawToken: string;
  markMfaVerified?: boolean;
  response?: NextResponse;
}): Promise<{ expiresAt: string; lastActivityAt: string }> {
  const now = new Date();
  const lastActivityAt = now.toISOString();
  const expiresAt = computeExpiryIso(now.getTime(), SESSION_TIMEOUT_SECONDS);
  const admin = createAdminClient();

  const patch: Record<string, unknown> = {
    last_activity_at: lastActivityAt,
    expires_at: expiresAt,
  };
  if (params.markMfaVerified) {
    patch.mfa_verified = true;
  }

  await admin
    .from("user_sessions")
    .update(patch)
    .eq("id", params.sessionId)
    .is("revoked_at", null);

  if (params.response) {
    attachSessionCookie(params.response, params.rawToken);
  } else {
    const cookieStore = await cookies();
    cookieStore.set(
      SESSION_COOKIE_NAME,
      params.rawToken,
      getSessionCookieOptions(SESSION_TIMEOUT_SECONDS)
    );
  }

  return { expiresAt, lastActivityAt };
}

/**
 * Revokes the current server session (logout / timeout) and clears cookies.
 */
export async function revokeCurrentServerSession(response?: NextResponse) {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      const tokenHash = hashSessionToken(rawToken);
      const admin = createAdminClient();
      await admin
        .from("user_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("session_token_hash", tokenHash)
        .is("revoked_at", null);
    }
  } catch {
    // Best-effort revocation even if table missing
  }

  if (response) {
    clearSessionCookiesOnResponse(response);
  } else {
    await clearSessionCookies();
  }
}

/**
 * Revokes all active sessions belonging to `userId` EXCEPT optionally one token hash.
 */
export async function revokeOtherUserSessions(userId: string) {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const currentHash = rawToken ? hashSessionToken(rawToken) : null;
    const admin = createAdminClient();

    let query = admin
      .from("user_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("revoked_at", null);

    if (currentHash) {
      query = query.neq("session_token_hash", currentHash);
    }
    await query;
  } catch {
    // Non-blocking if migration 0005 not yet applied
  }
}
