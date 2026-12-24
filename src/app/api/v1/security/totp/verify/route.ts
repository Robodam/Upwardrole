import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createServerSession } from "@/lib/auth/session";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  countRemainingRecoveryCodes,
  getSecuritySettings,
  issueRecoveryCodes,
  logSecurityEvent,
  sendSecurityNotificationEmail,
  setMfaVerifiedCookie,
  upsertSecuritySettings,
} from "@/lib/security/mfa";

const bodySchema = z.object({
  factorId: z.string().uuid().optional(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app."),
  purpose: z.enum(["setup", "login"]).default("setup"),
});

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser({ allowPendingMfa: true });
    const raw = await request.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid verification code.",
        400
      );
    }

    let factorId = parsed.data.factorId;
    if (!factorId) {
      const { data: list } = await supabase.auth.mfa.listFactors();
      const firstVerified = (list?.totp ?? []).find((f) => f.status === "verified");
      factorId = firstVerified?.id;
    }

    if (!factorId) {
      throw new AppError("NOT_FOUND", "No authenticator factor found to verify.", 404);
    }

    const { data: challenge, error: chalErr } = await supabase.auth.mfa.challenge({
      factorId,
    });
    if (chalErr || !challenge) {
      throw new AppError(
        "INTERNAL_ERROR",
        chalErr?.message ?? "Could not create verification challenge.",
        400
      );
    }

    const { error: verifyErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: parsed.data.code,
    });

    if (verifyErr) {
      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_totp_failed",
        channel: "totp",
        request,
      });
      throw new AppError(
        "VALIDATION_ERROR",
        "That code was incorrect or expired. Please try the current 6-digit code.",
        400
      );
    }

    await setMfaVerifiedCookie(user.id, "totp");
    await createServerSession({
      userId: user.id,
      mfaVerified: true,
      request,
    });

    let newRecoveryCodes: string[] | null = null;
    if (parsed.data.purpose === "setup") {
      const current = await getSecuritySettings(user.id);
      await upsertSecuritySettings(user.id, {
        mfa_enabled: true,
        totp_enabled: true,
        preferred_mfa_method: current.preferred_mfa_method ?? "totp",
        mfa_invite_completed_at: current.mfa_invite_completed_at ?? new Date().toISOString(),
      });

      const remaining = await countRemainingRecoveryCodes(user.id);
      if (remaining === 0) {
        newRecoveryCodes = await issueRecoveryCodes(user.id);
      }

      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_totp_enabled",
        channel: "totp",
        request,
      });
      if (user.email) {
        await sendSecurityNotificationEmail({
          userId: user.id,
          toEmail: user.email,
          subject: "Authenticator App MFA enabled",
          summary: "Authenticator App (TOTP) Multi-Factor Authentication was enabled on your UpwardRole account.",
        });
      }
    } else {
      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_login_verified",
        channel: "totp",
        request,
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
