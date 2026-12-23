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
      throw new AppError("VALIDATION_ERROR", "Invalid session ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: session } = await supabase
      .from("interview_sessions")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!session) throw new AppError("NOT_FOUND", "Interview session not found.", 404);

    const { data: questions } = await supabase
      .from("interview_questions")
      .select("*, interview_answers(*, interview_feedback(*))")
      .eq("session_id", id)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });

    return jsonSuccess({ session, questions: questions ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}
