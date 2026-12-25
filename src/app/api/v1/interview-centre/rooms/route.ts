import { z } from "zod";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserEntitlements } from "@/lib/entitlements/service";
import { getPeriodKey } from "@/lib/entitlements/definitions";
import { getExpansionCapabilities } from "@/lib/env";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const createRoomSchema = z.object({
  title: z.string().min(2).max(140),
  format: z.enum(["ai_mock", "one_to_one", "group"]).default("one_to_one"),
  jobTitle: z.string().max(140).optional().default(""),
  jobDescription: z.string().max(10_000).optional().default(""),
  instructions: z.string().max(2_000).optional().default(""),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().min(5).max(240),
  maxParticipants: z.number().int().min(2).max(50).optional().default(2),
  saveSessionOptIn: z.boolean().optional().default(false),
  recordingEnabled: z.boolean().optional().default(false),
  waitingRoomEnabled: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const entitlements = await getUserEntitlements(user.id);
    const periodKey = getPeriodKey("monthly");

    const [roomsRes, usageRes, invitationsRes] = await Promise.all([
      admin
        .from("interview_rooms")
        .select("*, interview_participants(*)")
        .eq("host_user_id", user.id)
        .order("scheduled_at", { ascending: false })
        .limit(40),
      admin
        .from("interview_usage")
        .select("minutes_reserved, minutes_used")
        .eq("user_id", user.id)
        .eq("period_key", periodKey),
      admin
        .from("interview_invitations")
        .select("id, room_id, invitee_name, invitee_email, status, expires_at")
        .eq("invitee_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const usedMinutes = (usageRes.data ?? []).reduce(
      (sum, r) => sum + Number(r.minutes_used || r.minutes_reserved || 0),
      0
    );
    const monthlyLimit = entitlements.features.interview_monthly_minutes.limit ?? 30;
    const maxDurationMin = entitlements.features.interview_max_duration_min.limit ?? 10;
    const maxParticipants = entitlements.features.group_interview_max_participants.limit ?? 2;

    return jsonSuccess({
      rooms: roomsRes.error?.code === "42P01" ? [] : roomsRes.data ?? [],
      incomingInvitations: invitationsRes.error ? [] : invitationsRes.data ?? [],
      allowance: {
        tier: entitlements.effectiveTier,
        maxDurationMinutes: maxDurationMin,
        monthlyMinutesLimit: monthlyLimit,
        monthlyMinutesUsed: usedMinutes,
        monthlyMinutesRemaining: Math.max(0, monthlyLimit - usedMinutes),
        maxParticipants,
      },
      videoManagedReady: getExpansionCapabilities().videoManaged,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = createRoomSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please check the interview room details.",
        400
      );
    }

    const input = parsed.data;
    const entitlements = await getUserEntitlements(user.id);
    const maxDuration = entitlements.features.interview_max_duration_min.limit ?? 10;
    const monthlyLimit = entitlements.features.interview_monthly_minutes.limit ?? 30;
    const maxAllowedParticipants =
      entitlements.features.group_interview_max_participants.limit ?? 2;

    // Strict server-side entitlement checks (cannot be bypassed by refresh or new tab)
    if (input.durationMinutes > maxDuration) {
      throw new AppError(
        "QUOTA_EXCEEDED",
        `Your ${entitlements.effectiveTier.toUpperCase()} plan allows up to ${maxDuration} minutes per interview session. Upgrade under Billing & Plans for longer sessions.`,
        403,
        {
          details: {
            maxDuration,
            requested: input.durationMinutes,
            upgradeUrl: "/settings/billing",
          },
        }
      );
    }

    if (input.maxParticipants > maxAllowedParticipants) {
      throw new AppError(
        "QUOTA_EXCEEDED",
        `Your ${entitlements.effectiveTier.toUpperCase()} plan supports up to ${maxAllowedParticipants} participants per video interview.`,
        403
      );
    }

    const admin = createAdminClient();
    const periodKey = getPeriodKey("monthly");
    const { data: usageRows } = await admin
      .from("interview_usage")
      .select("minutes_reserved, minutes_used")
      .eq("user_id", user.id)
      .eq("period_key", periodKey);

    const usedMinutes = (usageRows ?? []).reduce(
      (sum, r) => sum + Number(r.minutes_used || r.minutes_reserved || 0),
      0
    );

    if (usedMinutes + input.durationMinutes > monthlyLimit) {
      throw new AppError(
        "QUOTA_EXCEEDED",
        `This session needs ${input.durationMinutes} min, but you have ${Math.max(0, monthlyLimit - usedMinutes)} min remaining this month on ${entitlements.effectiveTier.toUpperCase()}.`,
        403
      );
    }

    const roomCode = `ur-${randomBytes(4).toString("hex")}`;
    const { data: room, error } = await admin
      .from("interview_rooms")
      .insert({
        host_user_id: user.id,
        title: input.title.trim(),
        format: input.format,
        job_title: input.jobTitle.trim() || null,
        job_description: input.jobDescription.trim() || null,
        instructions: input.instructions.trim() || null,
        scheduled_at: input.scheduledAt,
        duration_minutes: input.durationMinutes,
        max_participants: input.maxParticipants,
        save_session_opt_in: input.saveSessionOptIn,
        recording_enabled: input.recordingEnabled,
        waiting_room_enabled: input.waitingRoomEnabled,
        status: "scheduled",
        room_code: roomCode,
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    await admin.from("interview_participants").insert({
      room_id: room.id,
      user_id: user.id,
      partner_name: user.user_metadata?.full_name || user.email || "Host",
      partner_email: user.email ?? null,
      role: "host",
      rsvp_status: "accepted",
      recording_consent: input.recordingEnabled,
    });

    await admin.from("interview_usage").insert({
      user_id: user.id,
      room_id: room.id,
      period_key: periodKey,
      minutes_reserved: input.durationMinutes,
      minutes_used: 0,
    });

    return jsonSuccess({ room }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
