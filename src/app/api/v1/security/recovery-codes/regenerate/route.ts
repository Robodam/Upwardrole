import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  getSecuritySettings,
  hasValidMfaCookie,
  issueRecoveryCodes,
  logSecurityEvent,
  sendSecurityNotificationEmail,
} from "@/lib/security/mfa";

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const settings = await getSecuritySettings(user.id);
    const verified = await hasValidMfaCookie(user.id);
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (settings.mfa_enabled && !verified && aal?.currentLevel !== "aal2") {
      throw new AppError(
        "FORBIDDEN",
        "Please verify your identity with MFA before regenerating recovery codes.",
        403
      );
    }

    const codes = await issueRecoveryCodes(user.id);

    await logSecurityEvent({
      userId: user.id,
      eventType: "mfa_recovery_regenerated",
      request,
    });

    if (user.email) {
      await sendSecurityNotificationEmail({
        userId: user.id,
        toEmail: user.email,
        subject: "Backup recovery codes regenerated",
        summary: "Your UpwardRole MFA backup recovery codes were regenerated. All previous recovery codes are now invalid.",
      });
    }

    return jsonSuccess({ recoveryCodes: codes });
  } catch (err) {
    return jsonError(err);
  }
}
