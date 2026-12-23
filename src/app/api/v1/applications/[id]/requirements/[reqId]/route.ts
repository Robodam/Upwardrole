import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { patchRequirementSchema } from "@/lib/applications/schemas";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; reqId: string }> }
) {
  try {
    const { id, reqId } = await context.params;
    if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(reqId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchRequirementSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid requirement update.", 400);
    }

    const { data, error } = await supabase
      .from("job_requirements")
      .update({ ...parsed.data, is_user_edited: true })
      .eq("id", reqId)
      .eq("application_id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError("NOT_FOUND", "Requirement not found.", 404);
    }

    return jsonSuccess({ requirement: data });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; reqId: string }> }
) {
  try {
    const { id, reqId } = await context.params;
    if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(reqId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("job_requirements")
      .delete()
      .eq("id", reqId)
      .eq("application_id", id)
      .eq("user_id", user.id);

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
