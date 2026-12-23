import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const uuidSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();

    const { data: source, error: fetchError } = await supabase
      .from("applications")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !source) {
      throw new AppError("NOT_FOUND", "Application not found.", 404);
    }

    const { data: cloned, error: insertError } = await supabase
      .from("applications")
      .insert({
        user_id: user.id,
        job_title: `${source.job_title} (Copy)`,
        company_name: source.company_name,
        job_description: source.job_description,
        job_url: source.job_url,
        target_region: source.target_region,
        region_overrides: source.region_overrides ?? {},
        experience_level: source.experience_level,
        status: "draft",
        jd_hash: source.jd_hash,
        last_activity_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (insertError || !cloned) {
      throw new AppError("INTERNAL_ERROR", insertError?.message ?? "Clone failed.", 500);
    }

    // Clone requirements independently
    const { data: reqs } = await supabase
      .from("job_requirements")
      .select("*")
      .eq("application_id", id)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });

    if (reqs && reqs.length > 0) {
      await supabase.from("job_requirements").insert(
        reqs.map((r) => ({
          user_id: user.id,
          application_id: cloned.id,
          title: r.title,
          description: r.description,
          priority: r.priority,
          category: r.category,
          keywords: r.keywords ?? [],
          is_user_edited: r.is_user_edited,
          origin: r.origin,
          sort_order: r.sort_order,
        }))
      );
    }

    return jsonSuccess({ application: cloned }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
