import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const uuidSchema = z.string().uuid();
const applySchema = z.object({
  resumeId: z.string().uuid().nullable().optional(),
  coverLetter: z.string().max(6000).optional().default(""),
  applicationMethod: z.enum(["direct", "external", "linkedin"]).default("direct"),
  notes: z.string().max(1000).optional().default(""),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: vacancyId } = await context.params;
    if (!uuidSchema.safeParse(vacancyId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid vacancy ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = applySchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please check your application details.", 400);
    }

    const [vacRes, profileRes, careerRes] = await Promise.all([
      supabase.from("job_vacancies").select("*").eq("id", vacancyId).single(),
      supabase.from("profiles").select("full_name, email").eq("id", user.id).single(),
      supabase
        .from("career_profiles")
        .select("phone, location_display, headline")
        .eq("user_id", user.id)
        .single(),
    ]);

    if (!vacRes.data) throw new AppError("NOT_FOUND", "Vacancy not found.", 404);
    const v = vacRes.data;

    // Also create a linked Opportunity Hub application so existing workflows stay synced
    const { data: oppApp } = await supabase
      .from("applications")
      .insert({
        user_id: user.id,
        job_title: v.job_title,
        company_name: v.company_name,
        job_description: v.job_description,
        job_url: v.external_apply_url ?? null,
        target_region: v.region,
        status: "applied",
        applied_at: new Date().toISOString(),
        last_activity_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    const { data: jobApp, error } = await supabase
      .from("job_applications")
      .insert({
        user_id: user.id,
        vacancy_id: vacancyId,
        opportunity_application_id: oppApp?.id ?? null,
        resume_id: parsed.data.resumeId ?? null,
        job_title: v.job_title,
        company_name: v.company_name,
        application_method: parsed.data.applicationMethod,
        cover_letter: parsed.data.coverLetter,
        notes: parsed.data.notes,
        applicant_snapshot: {
          fullName: profileRes.data?.full_name ?? "",
          email: profileRes.data?.email ?? user.email ?? "",
          phone: careerRes.data?.phone ?? "",
          location: careerRes.data?.location_display ?? "",
          headline: careerRes.data?.headline ?? "",
        },
        status: "applied",
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ application: jobApp }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
