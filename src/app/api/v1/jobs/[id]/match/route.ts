import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { computeDeterministicJobMatch } from "@/lib/marketplace/schemas";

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
    const [vacRes, profileRes, expRes, skillRes, eduRes, careerRes] = await Promise.all([
      supabase.from("job_vacancies").select("*").eq("id", vacancyId).single(),
      supabase.from("profiles").select("industry").eq("id", user.id).single(),
      supabase
        .from("experiences")
        .select("job_title, employer, responsibilities")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
      supabase
        .from("skills")
        .select("name")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
      supabase
        .from("education")
        .select("qualification, field_of_study")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
      supabase
        .from("career_profiles")
        .select("headline, professional_summary")
        .eq("user_id", user.id)
        .single(),
    ]);

    if (!vacRes.data) throw new AppError("NOT_FOUND", "Vacancy not found.", 404);
    const v = vacRes.data;

    const match = computeDeterministicJobMatch({
      profileSkills: (skillRes.data ?? []).map((s) => s.name),
      profileRoles: (expRes.data ?? []).map((e) => e.job_title),
      profileQualifications: (eduRes.data ?? []).map((ed) =>
        `${ed.qualification} ${ed.field_of_study ?? ""}`.trim()
      ),
      profileIndustry: profileRes.data?.industry,
      profileText: [
        careerRes.data?.headline ?? "",
        careerRes.data?.professional_summary ?? "",
        ...(expRes.data ?? []).flatMap((e) => [
          e.job_title,
          e.employer,
          ...(e.responsibilities ?? []),
        ]),
      ].join(" "),
      vacancyTitle: v.job_title,
      vacancyIndustry: v.industry,
      vacancySkills: v.required_skills ?? [],
      vacancyQualifications: v.required_qualifications ?? [],
      vacancyDescription: v.job_description,
      sponsorshipStatus: v.sponsorship_status,
    });

    await supabase.from("job_recommendations").upsert(
      {
        user_id: user.id,
        vacancy_id: vacancyId,
        match_score: match.matchScore,
        skills_score: match.skillsScore,
        experience_score: match.experienceScore,
        qualification_score: match.qualificationScore,
        direction_score: match.directionScore,
        verdict: match.verdict,
        advice: match.advice,
        matched_skills: match.matchedSkills,
        missing_skills: match.missingSkills,
        sponsorship_note: match.sponsorshipNote,
      },
      { onConflict: "user_id,vacancy_id" }
    );

    return jsonSuccess({ match });
  } catch (err) {
    return jsonError(err);
  }
}
