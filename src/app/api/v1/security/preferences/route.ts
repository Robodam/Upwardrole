import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  getSecuritySettings,
  hasValidMfaCookie,
  logSecurityEvent,
  sendSecurityNotificationEmail,
  upsertSecuritySettings,
} from "@/lib/security/mfa";

const patchSchema = z.object({
  action: z.enum([
    "dismiss_invite",
    "set_preferred_method",
    "toggle_notifications",
    "disable_method",
    "disable_all_mfa",
  ]),
  method: z.enum(["totp", "email"]).optional(),
  enabled: z.boolean().optional(),
  totpFactorId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid security preference update.", 400);
    }

    const { action, method, enabled, totpFactorId } = parsed.data;
    const settings = await getSecuritySettings(user.id);

    if (action === "dismiss_invite") {
      await upsertSecuritySettings(user.id, {
        mfa_invite_dismissed_at: new Date().toISOString(),
      });
      return jsonSuccess({ dismissed: true });
    }

    if (action === "toggle_notifications") {
      await upsertSecuritySettings(user.id, {
        security_notifications_enabled: Boolean(enabled),
      });
      return jsonSuccess({ securityNotificationsEnabled: Boolean(enabled) });
    }

    // Sensitive MFA changes require an active verified MFA session when MFA is enabled
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const sessionVerified =
      (await hasValidMfaCookie(user.id)) || aal?.currentLevel === "aal2";
    if (settings.mfa_enabled && !sessionVerified) {
      throw new AppError(
        "FORBIDDEN",
        "Verify your current MFA method before changing or disabling MFA settings.",
        403
      );
    }

    if (action === "set_preferred_method" && method) {
      const enabledMap = {
        totp: settings.totp_enabled,
        email: settings.email_otp_enabled,
      };
      if (!enabledMap[method]) {
        throw new AppError(
          "VALIDATION_ERROR",
          "Enable that verification method before setting it as your default.",
          400
        );
      }
      await upsertSecuritySettings(user.id, { preferred_mfa_method: method });
      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_preferred_method_changed",
        channel: method,
        request,
      });
      return jsonSuccess({ preferredMethod: method });
    }

    if (action === "disable_method" && method) {
      if (method === "totp") {
        const { data: list } = await supabase.auth.mfa.listFactors();
        const targets = totpFactorId
          ? [totpFactorId]
          : (list?.totp ?? []).map((f) => f.id);
        for (const fId of targets) {
          await supabase.auth.mfa.unenroll({ factorId: fId }).catch(() => null);
        }
      }

      const nextTotp = method === "totp" ? false : settings.totp_enabled;
      const nextEmail = method === "email" ? false : settings.email_otp_enabled;
      const anyEnabled = nextTotp || nextEmail;
      const nextPreferred =
        settings.preferred_mfa_method === method
          ? nextTotp
            ? "totp"
            : nextEmail
              ? "email"
              : null
          : settings.preferred_mfa_method;

      await upsertSecuritySettings(user.id, {
        totp_enabled: nextTotp,
        email_otp_enabled: nextEmail,
        mfa_enabled: anyEnabled,
        preferred_mfa_method: nextPreferred,
      });

      await logSecurityEvent({
        userId: user.id,
        eventType: `mfa_${method}_disabled`,
        channel: method,
        request,
      });
      if (user.email) {
        await sendSecurityNotificationEmail({
          userId: user.id,
          toEmail: user.email,
          subject: `${method.toUpperCase()} MFA disabled`,
          summary: `${method.toUpperCase()} Multi-Factor Authentication was removed from your UpwardRole account.`,
        });
      }
      return jsonSuccess({ mfaEnabled: anyEnabled, preferredMethod: nextPreferred });
    }

    if (action === "disable_all_mfa") {
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.totp ?? []) {
        await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => null);
      }

      await upsertSecuritySettings(user.id, {
        mfa_enabled: false,
        totp_enabled: false,
        email_otp_enabled: false,
        preferred_mfa_method: null,
      });

      const admin = createAdminClient();
      await admin.from("mfa_recovery_codes").delete().eq("user_id", user.id);

      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_all_disabled",
        request,
      });
      if (user.email) {
        await sendSecurityNotificationEmail({
          userId: user.id,
          toEmail: user.email,
          subject: "Multi-Factor Authentication disabled",
          summary: "All Multi-Factor Authentication methods were disabled on your UpwardRole account.",
        });
      }
      return jsonSuccess({ mfaEnabled: false });
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
