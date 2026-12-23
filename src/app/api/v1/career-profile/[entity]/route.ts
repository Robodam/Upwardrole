import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  CAREER_ENTITIES,
  entitySchemas,
  type CareerEntity,
} from "@/lib/career-profile/schemas";
import { recomputeCareerCompleteness } from "@/lib/career-profile/recompute";

function assertEntity(entity: string): CareerEntity {
  if (!CAREER_ENTITIES.includes(entity as CareerEntity)) {
    throw new AppError("NOT_FOUND", `Unknown career profile section: ${entity}`, 404);
  }
  return entity as CareerEntity;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ entity: string }> }
) {
  try {
    const { entity: rawEntity } = await context.params;
    const entity = assertEntity(rawEntity);
    const { supabase, user } = await requireUser();

    const { data: careerProfile } = await supabase
      .from("career_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!careerProfile) {
      throw new AppError("NOT_FOUND", "Career profile not found.", 404);
    }

    const body = await request.json();
    const parsed = entitySchemas[entity].safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please check the required fields.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const row: Record<string, unknown> = {
      ...parsed.data,
      user_id: user.id,
      career_profile_id: careerProfile.id,
      origin: "user_entered",
      review_status: parsed.data.review_status ?? "confirmed",
    };

    if (entity === "skills" && typeof row.name === "string") {
      row.normalized_name = row.name.trim().toLowerCase();
    }

    const { data, error } = await supabase
      .from(entity)
      .insert(row)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", "That entry already exists in your profile.", 409);
      }
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    const completenessScore = await recomputeCareerCompleteness(supabase, user.id);

    return jsonSuccess({ item: data, completenessScore }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
