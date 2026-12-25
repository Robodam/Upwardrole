import { z } from "zod";
import { createHash, randomBytes } from "crypto";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicEnv, getServerEnv } from "@/lib/env";
import { createNotification } from "@/lib/notifications/server";
import { escapeHtml } from "@/lib/security/mfa-crypto";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const inviteSchema = z.object({
  contacts: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        email: z.string().email(),
      })
    )
    .min(1)
    .max(20),
  consentConfirmed: z.literal(true, {
    errorMap: () => ({
      message: "Please confirm you have permission to send interview invitations to these contacts.",
    }),
  }),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: roomId } = await context.params;
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = inviteSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please provide valid partner contacts.",
        400
      );
    }

    const admin = createAdminClient();
    const { data: room } = await admin
      .from("interview_rooms")
      .select("*")
      .eq("id", roomId)
      .eq("host_user_id", user.id)
      .maybeSingle();

    if (!room) throw new AppError("NOT_FOUND", "Interview room not found.", 404);

    const { count: currentParticipants } = await admin
      .from("interview_participants")
      .select("id", { count: "exact", head: true })
      .eq("room_id", roomId);

    if ((currentParticipants ?? 0) + parsed.data.contacts.length > room.max_participants) {
      throw new AppError(
        "QUOTA_EXCEEDED",
        `This room permits up to ${room.max_participants} total participants.`,
        403
      );
    }

    const env = getServerEnv();
    const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    let emailsSent = 0;

    for (const c of parsed.data.contacts) {
      const email = c.email.trim().toLowerCase();
      const rawToken = randomBytes(24).toString("base64url");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");

      const { data: matchedProfile } = await admin
        .from("profiles")
        .select("id")
        .ilike("email", email)
        .maybeSingle();

      await admin.from("interview_invitations").insert({
        room_id: roomId,
        invited_by_user_id: user.id,
        invitee_user_id: matchedProfile?.id ?? null,
        invitee_name: c.name.trim(),
        invitee_email: email,
        token_hash: tokenHash,
        status: "pending",
        expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(),
      });

      await admin.from("interview_participants").insert({
        room_id: roomId,
        user_id: matchedProfile?.id ?? null,
        partner_name: c.name.trim(),
        partner_email: email,
        role: "participant",
        rsvp_status: "pending",
      });

      if (matchedProfile?.id) {
        await createNotification({
          userId: matchedProfile.id,
          category: "employment",
          title: `Interview invitation: ${room.title}`,
          body: `${user.user_metadata?.full_name || user.email} invited you to a ${room.duration_minutes}-min mock interview.`,
          href: `/interview-centre/room/${roomId}`,
        });
      }

      if (env.RESEND_API_KEY) {
        const html = `
          <div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#17251F;">
            <h2 style="color:#174C3C;margin:0 0 8px;">UpwardRole Interview Invitation</h2>
            <p style="font-size:14px;">Hi ${escapeHtml(c.name)},</p>
            <p style="font-size:14px;">You have been invited to a <strong>${room.duration_minutes}-minute ${escapeHtml(room.format.replace(/_/g, " "))}</strong> mock interview: <strong>${escapeHtml(room.title)}</strong>.</p>
            <p style="font-size:13px;color:#66736D;">Scheduled: ${escapeHtml(new Date(room.scheduled_at).toUTCString())}</p>
            <a href="${escapeHtml(appUrl)}/interview-centre/room/${roomId}" style="display:inline-block;margin-top:12px;background:#174C3C;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600;">View &amp; Respond</a>
          </div>`;
        const emailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.ALERT_FROM_EMAIL,
            to: [email],
            subject: `Mock interview invite: ${room.title}`,
            html,
          }),
        }).catch(() => null);
        if (emailRes?.ok) emailsSent += 1;
      }
    }

    return jsonSuccess({
      invitedCount: parsed.data.contacts.length,
      emailsSent,
    });
  } catch (err) {
    return jsonError(err);
  }
}
