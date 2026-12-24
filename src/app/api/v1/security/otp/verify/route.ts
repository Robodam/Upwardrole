import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createServerSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  countRemainingRecoveryCodes,
  getMfaSigningSecret,
  getSecuritySettings,
  issueRecoveryCodes,
  logSecurityEvent,
  sendSecurityNotificationEmail,
  setMfaVerifiedCookie,
  upsertSecuritySettings,
} from "@/lib/security/mfa";
import { verifySecretHash } from "@/lib/security/mfa-crypto";

const verifySchema = z.object({
  channel: z.literal("email").default("email"),
  purpose: z
    .enum(["login", "setup", "disable", "regenerate_codes", "change_method"])
    .default("setup"),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireUser({ allowPendingMfa: true });
    const raw = await request.json();
    const parsed = verifySchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid verification code.",
        400
      );
    }

    const { purpose, code } = parsed.data;
    const admin = createAdminClient();

    const { data: challenge } = await admin
      .from("mfa_otp_challenges")
      .select("*")
      .eq("user_id", user.id)
      .eq("channel", "email")
      .eq("purpose", purpose)
      .is("consumed_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!challenge) {
      throw new AppError(
        "NOT_FOUND",
        "No active verification code found. Please request a new code.",
        404
      );
    }

    if (new Date(challenge.expires_at).getTime() < Date.now()) {
      throw new AppError(
        "VALIDATION_ERROR",
        "That verification code has expired. Please request a new code.",
        400
      );
    }

    if (challenge.attempts >= challenge.max_attempts) {
      throw new AppError(
        "RATE_LIMITED",
        "Too many failed attempts for this code. Please request a new one.",
        429
      );
    }

    const valid = verifySecretHash(code, challenge.code_hash, getMfaSigningSecret());
    if (!valid) {
      await admin
        .from("mfa_otp_challenges")
        .update({ attempts: challenge.attempts + 1 })
        .eq("id", challenge.id);

      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_otp_failed",
        channel: "email",
        request,
        metadata: { purpose },
      });

      throw new AppError(
        "VALIDATION_ERROR",
        `Incorrect verification code (${Math.max(0, challenge.max_attempts - challenge.attempts - 1)} attempts left).`,
        400
      );
    }

    await admin
      .from("mfa_otp_challenges")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", challenge.id);

    await setMfaVerifiedCookie(user.id, "email");
    await createServerSession({
      userId: user.id,
      mfaVerified: true,
      request,
    });

    let newRecoveryCodes: string[] | null = null;
    if (purpose === "setup") {
      const current = await getSecuritySettings(user.id);
      await upsertSecuritySettings(user.id, {
        mfa_enabled: true,
        email_otp_enabled: true,
        preferred_mfa_method: current.preferred_mfa_method ?? "email",
        mfa_invite_completed_at:
          current.mfa_invite_completed_at ?? new Date().toISOString(),
      });

      const remaining = await countRemainingRecoveryCodes(user.id);
      if (remaining === 0) {
        newRecoveryCodes = await issueRecoveryCodes(user.id);
      }

      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_email_enabled",
        channel: "email",
        request,
      });

      if (user.email) {
        await sendSecurityNotificationEmail({
          userId: user.id,
          toEmail: user.email,
          subject: "Email MFA enabled",
          summary: "Email Multi-Factor Authentication was enabled on your UpwardRole account.",
        });
      }
    } else {
      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_otp_verified",
        channel: "email",
        request,
        metadata: { purpose },
      });
    }

    return jsonSuccess({
      verified: true,
      recoveryCodes: newRecoveryCodes,
    });
  } catch (err) {
    return jsonError(err);
  }
}
