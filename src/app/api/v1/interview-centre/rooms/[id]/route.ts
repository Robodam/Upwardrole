import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { getExpansionCapabilities } from "@/lib/env";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const uuidSchema = z.string().uuid();
const patchSchema = z.object({
  status: z.enum(["scheduled", "waiting", "live", "ended", "canceled"]).optional(),
  saveSessionOptIn: z.boolean().optional(),
  recordingConsent: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid room ID.", 400);
    }

    const { user } = await requireUser();
    const admin = createAdminClient();

    const { data: room } = await admin
      .from("interview_rooms")
      .select("*, interview_participants(*)")
      .eq("id", id)
      .maybeSingle();

    if (!room) throw new AppError("NOT_FOUND", "Interview room not found.", 404);

    const isHost = room.host_user_id === user.id;
    const isParticipant = (room.interview_participants ?? []).some(
      (p: { user_id: string | null }) => p.user_id === user.id
    );
    if (!isHost && !isParticipant) {
      throw new AppError("FORBIDDEN", "You are not invited to this interview room.", 403);
    }

    const { data: messages } = await admin
      .from("interview_messages")
      .select("*")
      .eq("room_id", id)
      .order("created_at", { ascending: true })
      .limit(100);

    return jsonSuccess({
      room,
      isHost,
      messages: messages ?? [],
      videoManagedReady: getExpansionCapabilities().videoManaged,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid room ID.", 400);
    }

    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid room update.", 400);
    }

    const admin = createAdminClient();
    const { data: room } = await admin
      .from("interview_rooms")
      .select("id, host_user_id, duration_minutes")
      .eq("id", id)
      .maybeSingle();

    if (!room) throw new AppError("NOT_FOUND", "Interview room not found.", 404);

    if (parsed.data.status || parsed.data.saveSessionOptIn !== undefined) {
      if (room.host_user_id !== user.id) {
        throw new AppError("FORBIDDEN", "Only the host can update session status.", 403);
      }
      const patch: Record<string, unknown> = {};
      if (parsed.data.status) patch.status = parsed.data.status;
      if (parsed.data.saveSessionOptIn !== undefined) {
        patch.save_session_opt_in = parsed.data.saveSessionOptIn;
      }
      await admin.from("interview_rooms").update(patch).eq("id", id);

      if (parsed.data.status === "ended") {
        await admin
          .from("interview_usage")
          .update({ minutes_used: room.duration_minutes })
          .eq("room_id", id);
      }
    }

    if (parsed.data.recordingConsent !== undefined) {
      await admin
        .from("interview_participants")
        .update({ recording_consent: parsed.data.recordingConsent })
        .eq("room_id", id)
        .eq("user_id", user.id);
    }

    return jsonSuccess({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user } = await requireUser();
    const admin = createAdminClient();
    await admin
      .from("interview_rooms")
      .delete()
      .eq("id", id)
      .eq("host_user_id", user.id);
    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
