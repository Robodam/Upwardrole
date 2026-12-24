import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { assertFeatureAccess } from "@/lib/entitlements/service";

const uuidSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: vacancyId } = await context.params;
    if (!uuidSchema.safeParse(vacancyId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid vacancy ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: existing } = await supabase
      .from("saved_jobs")
      .select("id")
      .eq("user_id", user.id)
      .eq("vacancy_id", vacancyId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("saved_jobs")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", user.id);
      return jsonSuccess({ saved: false });
    }

    await assertFeatureAccess(user.id, "saved_jobs");

    await supabase.from("saved_jobs").insert({
      user_id: user.id,
      vacancy_id: vacancyId,
    });
    return jsonSuccess({ saved: true });
  } catch (err) {
    return jsonError(err);
  }
}
