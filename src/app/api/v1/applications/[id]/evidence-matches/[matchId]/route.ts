import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { patchEvidenceMatchSchema } from "@/lib/applications/schemas";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; matchId: string }> }
) {
  try {
    const { id, matchId } = await context.params;
    if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(matchId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchEvidenceMatchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid match update.", 400);
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.classification !== undefined)
      update.classification = parsed.data.classification;
    if (parsed.data.userNote !== undefined) update.user_note = parsed.data.userNote;
    if (parsed.data.reviewStatus !== undefined)
      update.review_status = parsed.data.reviewStatus;

    const { data, error } = await supabase
      .from("evidence_matches")
      .update(update)
      .eq("id", matchId)
      .eq("application_id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError("NOT_FOUND", "Evidence match not found.", 404);
    }

    return jsonSuccess({ match: data });
  } catch (err) {
    return jsonError(err);
  }
}
