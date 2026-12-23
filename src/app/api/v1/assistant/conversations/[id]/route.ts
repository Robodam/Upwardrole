import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid conversation ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: conversation } = await supabase
      .from("assistant_conversations")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!conversation) {
      throw new AppError("NOT_FOUND", "Conversation not found.", 404);
    }

    const { data: messages } = await supabase
      .from("assistant_messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    return jsonSuccess({ conversation, messages: messages ?? [] });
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
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid conversation ID.", 400);
    }

    const { supabase, user } = await requireUser();
    await supabase
      .from("assistant_conversations")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
