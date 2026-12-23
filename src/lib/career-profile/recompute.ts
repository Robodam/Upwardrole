import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateCompletenessScore } from "@/lib/career-profile/completeness";

export async function recomputeCareerCompleteness(
  supabase: SupabaseClient,
  userId: string
): Promise<number> {
  const [
    profileRes,
    expRes,
    achRes,
    skillRes,
    eduRes,
    certRes,
    projRes,
    volRes,
  ] = await Promise.all([
    supabase
      .from("career_profiles")
      .select("id, headline, professional_summary, contact_email, location_display")
      .eq("user_id", userId)
      .single(),
    supabase
      .from("experiences")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("achievements")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("skills")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("education")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("certifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("volunteering")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
  ]);

  const profile = profileRes.data;
  if (!profile) return 0;

  const score = calculateCompletenessScore({
    headline: profile.headline ?? "",
    professionalSummary: profile.professional_summary ?? "",
    contactEmail: profile.contact_email,
    locationDisplay: profile.location_display,
    experiencesCount: expRes.count ?? 0,
    achievementsCount: achRes.count ?? 0,
    skillsCount: skillRes.count ?? 0,
    educationCount: eduRes.count ?? 0,
    certificationsCount: certRes.count ?? 0,
    projectsCount: projRes.count ?? 0,
    volunteeringCount: volRes.count ?? 0,
  });

  await supabase
    .from("career_profiles")
    .update({ completeness_score: score })
    .eq("id", profile.id)
    .eq("user_id", userId);

  return score;
}
