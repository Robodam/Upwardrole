import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileDataForResume } from "@/lib/documents/ast";

export async function loadConfirmedProfileForResume(
  supabase: SupabaseClient,
  userId: string
): Promise<ProfileDataForResume> {
  const [
    profileRes,
    careerRes,
    expRes,
    achRes,
    skillRes,
    eduRes,
    certRes,
    projRes,
    volRes,
  ] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("id", userId).single(),
    supabase
      .from("career_profiles")
      .select(
        "headline, professional_summary, contact_email, phone, location_display, linkedin_url, portfolio_url"
      )
      .eq("user_id", userId)
      .single(),
    supabase
      .from("experiences")
      .select("id, job_title, employer, location, start_date, end_date, is_current, responsibilities")
      .eq("user_id", userId)
      .neq("review_status", "rejected")
      .order("sort_order", { ascending: true })
      .order("start_date", { ascending: false, nullsFirst: false }),
    supabase
      .from("achievements")
      .select("id, experience_id, statement")
      .eq("user_id", userId)
      .eq("review_status", "confirmed"),
    supabase
      .from("skills")
      .select("id, name, category")
      .eq("user_id", userId)
      .neq("review_status", "rejected")
      .order("name", { ascending: true }),
    supabase
      .from("education")
      .select("id, qualification, institution, location, start_date, end_date, grade, highlights")
      .eq("user_id", userId)
      .neq("review_status", "rejected")
      .order("end_date", { ascending: false, nullsFirst: true }),
    supabase
      .from("certifications")
      .select("id, name, issuer, issue_date")
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("projects")
      .select("id, name, role, summary, url, technologies, highlights")
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
    supabase
      .from("volunteering")
      .select("id, role, organisation, start_date, end_date, is_current, highlights")
      .eq("user_id", userId)
      .neq("review_status", "rejected"),
  ]);

  return {
    fullName: profileRes.data?.full_name || "Your Name",
    headline: careerRes.data?.headline ?? "",
    professionalSummary: careerRes.data?.professional_summary ?? "",
    contactEmail: careerRes.data?.contact_email ?? profileRes.data?.email ?? null,
    phone: careerRes.data?.phone ?? null,
    locationDisplay: careerRes.data?.location_display ?? null,
    linkedinUrl: careerRes.data?.linkedin_url ?? null,
    portfolioUrl: careerRes.data?.portfolio_url ?? null,
    experiences: expRes.data ?? [],
    achievements: achRes.data ?? [],
    skills: skillRes.data ?? [],
    education: eduRes.data ?? [],
    certifications: certRes.data ?? [],
    projects: projRes.data ?? [],
    volunteering: volRes.data ?? [],
  };
}

export async function getNextResumeVersion(
  supabase: SupabaseClient,
  userId: string,
  applicationId: string
): Promise<number> {
  const { data } = await supabase
    .from("resumes")
    .select("version_number")
    .eq("application_id", applicationId)
    .eq("user_id", userId)
    .order("version_number", { ascending: false })
    .limit(1);

  return (data?.[0]?.version_number ?? 0) + 1;
}
