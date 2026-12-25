import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { getPeriodKey } from "@/lib/entitlements/definitions";
import { createNotification } from "@/lib/notifications/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const reportOutputSchema = z.object({
  summary: z.string(),
  observations: z.array(z.string()).max(5),
  improvements: z.array(z.string()).max(5),
  nextSteps: z.array(z.string()).max(5),
  suggestedSkills: z.array(z.string()).max(6),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const periodKey = getPeriodKey("monthly");

    const [
      appsRes,
      resumesRes,
      interviewsRes,
      skillsRes,
      connsRes,
      postsRes,
      reportsRes,
    ] = await Promise.all([
      admin.from("applications").select("id, created_at").eq("user_id", user.id),
      admin.from("resumes").select("id, created_at").eq("user_id", user.id),
      admin.from("interview_sessions").select("id, created_at").eq("user_id", user.id),
      admin.from("skills").select("id, created_at").eq("user_id", user.id),
      admin
        .from("user_connections")
        .select("id, connected_at")
        .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`),
      admin.from("community_posts").select("id, created_at").eq("author_user_id", user.id),
      admin
        .from("career_reports")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    const inCurrentMonth = (iso?: string | null) =>
      Boolean(iso && iso.startsWith(periodKey));

    const monthly = {
      applications: (appsRes.data ?? []).filter((r) => inCurrentMonth(r.created_at)).length,
      cvUpdates: (resumesRes.data ?? []).filter((r) => inCurrentMonth(r.created_at)).length,
      interviews: (interviewsRes.data ?? []).filter((r) => inCurrentMonth(r.created_at)).length,
      skillsAdded: (skillsRes.data ?? []).filter((r) => inCurrentMonth(r.created_at)).length,
      connections: (connsRes.data ?? []).filter((r) => inCurrentMonth(r.connected_at)).length,
      postsPublished: (postsRes.data ?? []).filter((r) => inCurrentMonth(r.created_at)).length,
    };

    const totals = {
      applications: (appsRes.data ?? []).length,
      cvVersions: (resumesRes.data ?? []).length,
      interviews: (interviewsRes.data ?? []).length,
      skills: (skillsRes.data ?? []).length,
      connections: (connsRes.data ?? []).length,
      postsPublished: (postsRes.data ?? []).length,
    };

    return jsonSuccess({
      periodKey,
      monthly,
      totals,
      reports: reportsRes.error?.code === "42P01" ? [] : reportsRes.data ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const periodKey = getPeriodKey("monthly");

    const [appsRes, resumesRes, interviewsRes, skillsRes] = await Promise.all([
      admin.from("applications").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      admin.from("resumes").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      admin.from("interview_sessions").select("id", { count: "exact", head: true }).eq("user_id", user.id),
      admin.from("skills").select("name").eq("user_id", user.id).limit(25),
    ]);

    const metrics = {
      totalApplications: appsRes.count ?? 0,
      totalResumes: resumesRes.count ?? 0,
      totalInterviews: interviewsRes.count ?? 0,
      savedSkillsCount: (skillsRes.data ?? []).length,
    };

    const ai = await runStructuredWorkflow({
      userId: user.id,
      workflow: "monthly_career_growth_report",
      tier: "fast",
      systemPrompt: `You are UpwardRole's encouraging Career Growth Coach.
Analyse the candidate's real platform activity without inventing achievements or implying application counts guarantee employment.
Return ONLY JSON: { "summary", "observations": [], "improvements": [], "nextSteps": [], "suggestedSkills": [] }`,
      userPrompt: JSON.stringify({
        month: periodKey,
        metrics,
        skills: (skillsRes.data ?? []).map((s) => s.name),
      }),
      schema: reportOutputSchema,
      timeoutMs: 25_000,
    });

    const { data: report, error } = await admin
      .from("career_reports")
      .upsert(
        {
          user_id: user.id,
          period_key: periodKey,
          metrics,
          ai_summary: ai.summary,
          observations: ai.observations,
          improvements: ai.improvements,
          next_steps: ai.nextSteps,
          suggested_skills: ai.suggestedSkills,
        },
        { onConflict: "user_id,period_key" }
      )
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    await createNotification({
      userId: user.id,
      category: "platform",
      title: `Your ${periodKey} Career Growth Report is ready`,
      body: ai.summary.slice(0, 140),
      href: "/career-growth",
    });

    return jsonSuccess({ report }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
