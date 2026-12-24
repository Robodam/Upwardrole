import { requireUser } from "@/lib/auth/require-user";
import { revokeOtherUserSessions } from "@/lib/auth/session";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { logSecurityEvent, sendSecurityNotificationEmail } from "@/lib/security/mfa";

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const { error } = await supabase.auth.signOut({ scope: "others" });
    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500);
    }

    await revokeOtherUserSessions(user.id);

    await logSecurityEvent({
      userId: user.id,
      eventType: "sessions_signed_out_others",
      request,
    });

    if (user.email) {
      await sendSecurityNotificationEmail({
        userId: user.id,
        toEmail: user.email,
        subject: "Signed out of other devices",
        summary: "You signed out all other active UpwardRole browser sessions and devices.",
      });
    }

    return jsonSuccess({ signedOutOthers: true });
  } catch (err) {
    return jsonError(err);
  }
}
