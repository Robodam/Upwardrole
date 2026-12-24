import { requireUser } from "@/lib/auth/require-user";
import { getMfaCapabilities } from "@/lib/env";
import { jsonError, jsonSuccess } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  countRemainingRecoveryCodes,
  getSecuritySettings,
  hasValidMfaCookie,
} from "@/lib/security/mfa";
import { maskEmail } from "@/lib/security/mfa-crypto";

export async function GET() {
  try {
    const { supabase, user } = await requireUser({ allowPendingMfa: true });
    const admin = createAdminClient();

    const [settings, factorsRes, remainingRecovery, auditRes, cookieVerified] =
      await Promise.all([
        getSecuritySettings(user.id),
        supabase.auth.mfa.listFactors(),
        countRemainingRecoveryCodes(user.id),
        admin
          .from("security_audit_events")
          .select("id, event_type, channel, ip_hint, metadata, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(15),
        hasValidMfaCookie(user.id),
      ]);

    const verifiedTotpFactors = (factorsRes.data?.totp ?? [])
      .filter((f) => f.status === "verified")
      .map((f) => ({
        id: f.id,
        friendlyName: f.friendly_name ?? "Authenticator App",
        createdAt: f.created_at,
      }));

    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const totpActive = settings.totp_enabled || verifiedTotpFactors.length > 0;
    const mfaEnabled =
      settings.mfa_enabled || totpActive || settings.email_otp_enabled;

    const sessionVerified =
      !mfaEnabled || cookieVerified || aal?.currentLevel === "aal2";

    return jsonSuccess({
      mfaEnabled,
      preferredMethod:
        settings.preferred_mfa_method ??
        (totpActive ? "totp" : settings.email_otp_enabled ? "email" : null),
      methods: {
        totp: { enabled: totpActive, factors: verifiedTotpFactors },
        email: {
          enabled: settings.email_otp_enabled,
          emailMasked: user.email ? maskEmail(user.email) : null,
          emailVerified: Boolean(user.email_confirmed_at),
        },
      },
      inviteDismissedAt: settings.mfa_invite_dismissed_at,
      inviteCompletedAt: settings.mfa_invite_completed_at,
      securityNotificationsEnabled: settings.security_notifications_enabled,
      remainingRecoveryCodes: remainingRecovery,
      sessionVerified,
      capabilities: getMfaCapabilities(),
      auditEvents: auditRes.data ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}
