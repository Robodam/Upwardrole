import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const msgSchema = z.object({
  body: z.string().min(1).max(2000),
  messageType: z.enum(["chat", "reschedule", "cancel"]).optional().default("chat"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: roomId } = await context.params;
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = msgSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please enter a message.", 400);
    }

    const admin = createAdminClient();
    const { data: room } = await admin
      .from("interview_rooms")
      .select("id, host_user_id, interview_participants(user_id)")
      .eq("id", roomId)
      .maybeSingle();

    if (!room) throw new AppError("NOT_FOUND", "Interview room not found.", 404);
    const allowed =
      room.host_user_id === user.id ||
      (room.interview_participants ?? []).some(
        (p: { user_id: string | null }) => p.user_id === user.id
      );
    if (!allowed) throw new AppError("FORBIDDEN", "Not a participant in this room.", 403);

    const { data: message, error } = await admin
      .from("interview_messages")
      .insert({
        room_id: roomId,
        sender_user_id: user.id,
        body: parsed.data.body.trim(),
        message_type: parsed.data.messageType,
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ message }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
