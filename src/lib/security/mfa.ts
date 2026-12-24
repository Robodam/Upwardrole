import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  escapeHtml,
  generateRecoveryCodes,
  hashSecret,
  normalizeRecoveryCode,
  signMfaCookiePayload,
  verifyMfaCookiePayload,
  verifySecretHash,
  type MfaCookiePayload,
} from "@/lib/security/mfa-crypto";

export const MFA_COOKIE_NAME = "ur_mfa_ok";
const MFA_COOKIE_TTL_SECONDS = 600; // Matches 10-minute inactivity session timeout

export type MfaMethod = "totp" | "email";
export type OtpPurpose =
  | "login"
  | "setup"
  | "disable"
  | "regenerate_codes"
  | "change_method";

export interface UserSecuritySettingsRow {
  user_id: string;
  mfa_enabled: boolean;
  preferred_mfa_method: MfaMethod | null;
  totp_enabled: boolean;
  email_otp_enabled: boolean;
  mfa_invite_dismissed_at: string | null;
  mfa_invite_completed_at: string | null;
  security_notifications_enabled: boolean;
}

export function getMfaSigningSecret(): string {
  const env = getServerEnv();
  const key = env.MFA_ENCRYPTION_KEY || env.SUPABASE_SERVICE_ROLE_KEY || env.CRON_SECRET;
  if (!key) {
    throw new AppError(
      "INTERNAL_ERROR",
      "MFA signing secret is not configured. Add MFA_ENCRYPTION_KEY to your environment.",
      503
    );
  }
  return key;
}

export async function setMfaVerifiedCookie(
  userId: string,
  method: MfaCookiePayload["method"]
) {
  const payload: MfaCookiePayload = {
    uid: userId,
    method,
    exp: Math.floor(Date.now() / 1000) + MFA_COOKIE_TTL_SECONDS,
  };
  const token = signMfaCookiePayload(payload, getMfaSigningSecret());
  const cookieStore = await cookies();
  cookieStore.set(MFA_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MFA_COOKIE_TTL_SECONDS,
  });
}

export async function clearMfaVerifiedCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(MFA_COOKIE_NAME);
}

export async function hasValidMfaCookie(userId: string): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(MFA_COOKIE_NAME)?.value;
    return verifyMfaCookiePayload(token, userId, getMfaSigningSecret()) !== null;
  } catch {
    return false;
  }
}

export async function getSecuritySettings(
  userId: string
): Promise<UserSecuritySettingsRow> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("user_security_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    // Graceful default when migration 0004 hasn't been applied yet
    return {
      user_id: userId,
      mfa_enabled: false,
      preferred_mfa_method: null,
      totp_enabled: false,
      email_otp_enabled: false,
      mfa_invite_dismissed_at: null,
      mfa_invite_completed_at: null,
      security_notifications_enabled: true,
    };
  }

  if (data) return data as UserSecuritySettingsRow;

  return {
    user_id: userId,
    mfa_enabled: false,
    preferred_mfa_method: null,
    totp_enabled: false,
    email_otp_enabled: false,
    mfa_invite_dismissed_at: null,
    mfa_invite_completed_at: null,
    security_notifications_enabled: true,
  };
}

export async function upsertSecuritySettings(
  userId: string,
  patch: Partial<Omit<UserSecuritySettingsRow, "user_id">>
) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("user_security_settings")
    .upsert(
      { user_id: userId, ...patch },
      { onConflict: "user_id" }
    )
    .select("*")
    .single();

  if (error) {
    throw new AppError(
      "INTERNAL_ERROR",
      error.code === "42P01"
        ? "Security tables are not installed yet. Please apply migration 0004_mfa_onboarding_entitlements.sql in Supabase."
        : error.message,
      500
    );
  }
  return data as UserSecuritySettingsRow;
}

export async function logSecurityEvent(params: {
  userId: string;
  eventType: string;
  channel?: string | null;
  request?: Request;
  metadata?: Record<string, unknown>;
}) {
  try {
    const admin = createAdminClient();
    const forwarded = params.request?.headers.get("x-forwarded-for");
    const ipHint = forwarded ? forwarded.split(",")[0]?.trim().slice(0, 64) : null;
    const ua = params.request?.headers.get("user-agent")?.slice(0, 200) ?? null;

    await admin.from("security_audit_events").insert({
      user_id: params.userId,
      event_type: params.eventType,
      channel: params.channel ?? null,
      ip_hint: ipHint,
      user_agent: ua,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-blocking audit write
  }
}

export async function sendEmailOtp(params: {
  toEmail: string;
  code: string;
  purpose: OtpPurpose;
}) {
  const env = getServerEnv();
  if (!env.RESEND_API_KEY) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Email verification codes require RESEND_API_KEY to be configured.",
      503
    );
  }

  const purposeLabels: Record<OtpPurpose, string> = {
    login: "sign in to your account",
    setup: "enable Email MFA",
    disable: "disable Multi-Factor Authentication",
    regenerate_codes: "regenerate recovery codes",
    change_method: "change your preferred MFA method",
  };

  const label = escapeHtml(purposeLabels[params.purpose]);
  const safeCode = escapeHtml(params.code);

  const html = `
  <div style="font-family: Inter, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #17251F;">
    <div style="background: #174C3C; color: #ffffff; padding: 18px 22px; border-radius: 12px 12px 0 0;">
      <p style="margin: 0; font-size: 16px; font-weight: 700;">UpwardRole Security Code</p>
    </div>
    <div style="border: 1px solid #E3E9E4; border-top: 0; padding: 24px; border-radius: 0 0 12px 12px; background: #ffffff;">
      <p style="margin: 0 0 12px; font-size: 14px;">Use this one-time verification code to ${label}:</p>
      <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; text-align: center; padding: 16px; background: #F7F8F4; border-radius: 10px; border: 1px solid #E3E9E4; color: #174C3C; margin: 16px 0;">
        ${safeCode}
      </div>
      <p style="margin: 12px 0 0; font-size: 12px; color: #66736D;">
        This code expires in <strong>10 minutes</strong> and can only be used once.
        If you did not request this code, we recommend changing your password immediately.
      </p>
    </div>
  </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.ALERT_FROM_EMAIL,
      to: [params.toEmail],
      subject: `${params.code} is your UpwardRole verification code`,
      html,
    }),
  });

  if (!res.ok) {
    let detail = "Could not deliver verification email. Please try again shortly.";
    try {
      const errJson = (await res.json()) as { message?: string };
      if (errJson?.message) {
        detail = errJson.message.includes("testing emails")
          ? "Email OTP is currently in Resend test mode and can only send to the account owner's email until a custom domain is verified in Resend."
          : errJson.message;
      }
    } catch {
      // Keep fallback message
    }
    throw new AppError("INTERNAL_ERROR", detail, 502, { retryable: true });
  }
}

export async function sendSecurityNotificationEmail(params: {
  userId: string;
  toEmail: string;
  subject: string;
  summary: string;
}) {
  try {
    const env = getServerEnv();
    if (!env.RESEND_API_KEY) return;

    const settings = await getSecuritySettings(params.userId);
    if (!settings.security_notifications_enabled) return;

    const html = `
    <div style="font-family: Inter, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #17251F;">
      <div style="background: #174C3C; color: #ffffff; padding: 16px 22px; border-radius: 12px 12px 0 0;">
        <p style="margin: 0; font-size: 15px; font-weight: 700;">UpwardRole Security Notice</p>
      </div>
      <div style="border: 1px solid #E3E9E4; border-top: 0; padding: 22px; border-radius: 0 0 12px 12px; background: #ffffff;">
        <p style="margin: 0 0 10px; font-size: 14px;">${escapeHtml(params.summary)}</p>
        <p style="margin: 10px 0 0; font-size: 12px; color: #66736D;">
          Time: ${escapeHtml(new Date().toUTCString())}. If you did not make this change, sign in to UpwardRole Settings → Security and reset your password immediately.
        </p>
      </div>
    </div>`;

    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.ALERT_FROM_EMAIL,
        to: [params.toEmail],
        subject: `UpwardRole security alert: ${params.subject}`,
        html,
      }),
    });
  } catch {
    // Non-blocking notification
  }
}

export async function issueRecoveryCodes(userId: string): Promise<string[]> {
  const admin = createAdminClient();
  const secret = getMfaSigningSecret();
  const codes = generateRecoveryCodes(8);

  // Invalidate all previous codes before inserting the new hashed batch
  await admin.from("mfa_recovery_codes").delete().eq("user_id", userId);

  const { error } = await admin.from("mfa_recovery_codes").insert(
    codes.map((c) => ({
      user_id: userId,
      code_hash: hashSecret(normalizeRecoveryCode(c), secret),
    }))
  );

  if (error) {
    throw new AppError("INTERNAL_ERROR", error.message, 500);
  }

  return codes;
}

export async function countRemainingRecoveryCodes(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { count, error } = await admin
    .from("mfa_recovery_codes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("used_at", null);

  if (error) return 0;
  return count ?? 0;
}

export async function consumeRecoveryCode(
  userId: string,
  submittedCode: string
): Promise<boolean> {
  const admin = createAdminClient();
  const secret = getMfaSigningSecret();
  const normalized = normalizeRecoveryCode(submittedCode);
  if (normalized.length < 8) return false;

  const { data: rows, error } = await admin
    .from("mfa_recovery_codes")
    .select("id, code_hash")
    .eq("user_id", userId)
    .is("used_at", null);

  if (error || !rows || rows.length === 0) return false;

  const matched = rows.find((r) => verifySecretHash(normalized, r.code_hash, secret));
  if (!matched) return false;

  await admin
    .from("mfa_recovery_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", matched.id)
    .is("used_at", null);

  return true;
}
