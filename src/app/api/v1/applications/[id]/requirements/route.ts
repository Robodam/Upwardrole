import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { createRequirementSchema } from "@/lib/applications/schemas";

const uuidSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: app } = await supabase
      .from("applications")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!app) {
      throw new AppError("NOT_FOUND", "Application not found.", 404);
    }

    const raw = await request.json();
    const parsed = createRequirementSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please check the requirement fields.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const { data, error } = await supabase
      .from("job_requirements")
      .insert({
        user_id: user.id,
        application_id: id,
        title: parsed.data.title.trim(),
        description: parsed.data.description?.trim() || null,
        priority: parsed.data.priority,
        category: parsed.data.category,
        keywords: parsed.data.keywords ?? [],
        is_user_edited: true,
        origin: "user_entered",
        sort_order: 99,
      })
      .select("*")
      .single();

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ requirement: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
