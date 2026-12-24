import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  getMfaSigningSecret,
  logSecurityEvent,
  sendEmailOtp,
} from "@/lib/security/mfa";
import {
  generateNumericOtp,
  hashSecret,
  maskEmail,
} from "@/lib/security/mfa-crypto";

const sendSchema = z.object({
  channel: z.literal("email").default("email"),
  purpose: z
    .enum(["login", "setup", "disable", "regenerate_codes", "change_method"])
    .default("setup"),
});

const RESEND_COOLDOWN_SECONDS = 60;
const HOURLY_MAX_CODES = 6;
const EXPIRY_MINUTES = 10;

export async function POST(request: Request) {
  try {
    const { user } = await requireUser({ allowPendingMfa: true });
    const raw = await request.json();
    const parsed = sendSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid verification request.", 400);
    }

    const { purpose } = parsed.data;
    if (!user.email) {
      throw new AppError("VALIDATION_ERROR", "No verified email found on your account.", 400);
    }

    const admin = createAdminClient();

    // Enforce resend cooldown & hourly rate limit per user
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: recentRows, error: recentErr } = await admin
      .from("mfa_otp_challenges")
      .select("created_at")
      .eq("user_id", user.id)
      .eq("channel", "email")
      .gte("created_at", oneHourAgo)
      .order("created_at", { ascending: false });

    if (recentErr?.code === "42P01") {
      throw new AppError(
        "INTERNAL_ERROR",
        "Security tables are not installed yet. Run migration 0004_mfa_onboarding_entitlements.sql in Supabase SQL Editor.",
        503
      );
    }

    const recent = recentRows ?? [];
    if (recent.length >= HOURLY_MAX_CODES) {
      throw new AppError(
        "RATE_LIMITED",
        "Too many verification codes requested in the last hour. Please wait and try again.",
        429
      );
    }
    const latest = recent[0];
    if (latest) {
      const elapsedSec = (Date.now() - new Date(latest.created_at).getTime()) / 1000;
      if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
        throw new AppError(
          "RATE_LIMITED",
          `Please wait ${Math.ceil(RESEND_COOLDOWN_SECONDS - elapsedSec)} seconds before requesting another code.`,
          429
        );
      }
    }

    const code = generateNumericOtp(6);
    const expiresAt = new Date(Date.now() + EXPIRY_MINUTES * 60 * 1000).toISOString();
    const codeHash = hashSecret(code, getMfaSigningSecret());
    const destinationMasked = maskEmail(user.email);

    await sendEmailOtp({ toEmail: user.email, code, purpose });

    // Invalidate older unconsumed challenges for same channel+purpose
    await admin
      .from("mfa_otp_challenges")
      .update({ consumed_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("channel", "email")
      .eq("purpose", purpose)
      .is("consumed_at", null);

    await admin.from("mfa_otp_challenges").insert({
      user_id: user.id,
      channel: "email",
      purpose,
      destination_masked: destinationMasked,
      code_hash: codeHash,
      expires_at: expiresAt,
    });

    await logSecurityEvent({
      userId: user.id,
      eventType: "mfa_otp_sent",
      channel: "email",
      request,
      metadata: { purpose },
    });

    // NEVER return the plaintext code in API response or logs
    return jsonSuccess({
      sent: true,
      channel: "email",
      destinationMasked,
      expiresInSeconds: EXPIRY_MINUTES * 60,
      resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    });
  } catch (err) {
    return jsonError(err);
  }
}
