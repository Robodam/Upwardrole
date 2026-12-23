import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  CAREER_ENTITIES,
  entitySchemas,
  type CareerEntity,
} from "@/lib/career-profile/schemas";
import { recomputeCareerCompleteness } from "@/lib/career-profile/recompute";

const uuidSchema = z.string().uuid();

function assertEntity(entity: string): CareerEntity {
  if (!CAREER_ENTITIES.includes(entity as CareerEntity)) {
    throw new AppError("NOT_FOUND", `Unknown career profile section: ${entity}`, 404);
  }
  return entity as CareerEntity;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ entity: string; id: string }> }
) {
  try {
    const { entity: rawEntity, id } = await context.params;
    const entity = assertEntity(rawEntity);
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid item ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const body = await request.json();
    const parsed = entitySchemas[entity].partial().safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please check the fields.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const update: Record<string, unknown> = { ...parsed.data };
    if (entity === "skills" && typeof update.name === "string") {
      update.normalized_name = update.name.trim().toLowerCase();
    }

    const { data, error } = await supabase
      .from(entity)
      .update(update)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError("NOT_FOUND", "Item not found.", 404);
    }

    const completenessScore = await recomputeCareerCompleteness(supabase, user.id);

    return jsonSuccess({ item: data, completenessScore });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ entity: string; id: string }> }
) {
  try {
    const { entity: rawEntity, id } = await context.params;
    const entity = assertEntity(rawEntity);
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid item ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from(entity)
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    const completenessScore = await recomputeCareerCompleteness(supabase, user.id);

    return jsonSuccess({ deleted: true, completenessScore });
  } catch (err) {
    return jsonError(err);
  }
}
