import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createServerSession } from "@/lib/auth/session";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  consumeRecoveryCode,
  countRemainingRecoveryCodes,
  logSecurityEvent,
  sendSecurityNotificationEmail,
  setMfaVerifiedCookie,
} from "@/lib/security/mfa";

const bodySchema = z.object({
  code: z.string().min(8).max(20),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireUser({ allowPendingMfa: true });
    const raw = await request.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Enter a valid backup recovery code.", 400);
    }

    const ok = await consumeRecoveryCode(user.id, parsed.data.code);
    if (!ok) {
      await logSecurityEvent({
        userId: user.id,
        eventType: "mfa_recovery_failed",
        channel: "recovery",
        request,
      });
      throw new AppError(
        "VALIDATION_ERROR",
        "That recovery code is invalid or has already been used.",
        400
      );
    }

    await setMfaVerifiedCookie(user.id, "recovery");
    await createServerSession({
      userId: user.id,
      mfaVerified: true,
      request,
    });
    const remaining = await countRemainingRecoveryCodes(user.id);

    await logSecurityEvent({
      userId: user.id,
      eventType: "mfa_recovery_used",
      channel: "recovery",
      request,
      metadata: { remaining },
    });

    if (user.email) {
      await sendSecurityNotificationEmail({
        userId: user.id,
        toEmail: user.email,
        subject: "Backup recovery code used",
        summary: `A backup recovery code was used to verify your UpwardRole sign-in. ${remaining} unused recovery codes remain.`,
      });
    }

    return jsonSuccess({ verified: true, remainingRecoveryCodes: remaining });
  } catch (err) {
    return jsonError(err);
  }
}
