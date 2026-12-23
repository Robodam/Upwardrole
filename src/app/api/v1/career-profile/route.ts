import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { careerProfilePatchSchema } from "@/lib/career-profile/schemas";
import { recomputeCareerCompleteness } from "@/lib/career-profile/recompute";

export async function GET() {
  try {
    const { supabase, user } = await requireUser();

    // Ensure career_profile row exists even for edge-case pre-trigger users
    let { data: careerProfile } = await supabase
      .from("career_profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (!careerProfile) {
      const inserted = await supabase
        .from("career_profiles")
        .insert({ user_id: user.id, contact_email: user.email ?? null })
        .select("*")
        .single();
      careerProfile = inserted.data;
    }

    const [
      experiences,
      achievements,
      skills,
      education,
      certifications,
      projects,
      volunteering,
    ] = await Promise.all([
      supabase
        .from("experiences")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true })
        .order("start_date", { ascending: false, nullsFirst: false }),
      supabase
        .from("achievements")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("skills")
        .select("*")
        .eq("user_id", user.id)
        .order("category", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("education")
        .select("*")
        .eq("user_id", user.id)
        .order("end_date", { ascending: false, nullsFirst: true }),
      supabase
        .from("certifications")
        .select("*")
        .eq("user_id", user.id)
        .order("issue_date", { ascending: false, nullsFirst: true }),
      supabase
        .from("projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("volunteering")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    return jsonSuccess({
      careerProfile,
      experiences: experiences.data ?? [],
      achievements: achievements.data ?? [],
      skills: skills.data ?? [],
      education: education.data ?? [],
      certifications: certifications.data ?? [],
      projects: projects.data ?? [],
      volunteering: volunteering.data ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = careerProfilePatchSchema.safeParse(raw);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid career profile fields.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const update: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.professional_summary !== undefined) {
      update.summary_origin = "user_entered";
      update.summary_status = parsed.data.summary_status ?? "confirmed";
    }

    const { data, error } = await supabase
      .from("career_profiles")
      .update(update)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    const completenessScore = await recomputeCareerCompleteness(supabase, user.id);

    return jsonSuccess({
      careerProfile: { ...data, completeness_score: completenessScore },
    });
  } catch (err) {
    return jsonError(err);
  }
}
