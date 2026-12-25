import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const transformSchema = z.object({
  projectName: z.string().min(2).max(160),
  rawDescription: z.string().min(5).max(3000),
  languages: z.array(z.string().max(40)).max(15).optional().default([]),
  url: z.string().max(400).nullable().optional(),
  source: z.enum(["github", "linkedin", "manual"]).default("github"),
});

const cvProjectOutputSchema = z.object({
  cvDescription: z.string(),
  bullets: z.array(z.string()).max(4),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const [ghRes, liRes, projRes] = await Promise.all([
      admin
        .from("github_connections")
        .select("github_username, avatar_url, connected_at")
        .eq("user_id", user.id)
        .maybeSingle(),
      admin
        .from("linkedin_connections")
        .select("display_name, import_mode, connected_at")
        .eq("user_id", user.id)
        .maybeSingle(),
      admin
        .from("imported_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
    ]);

    return jsonSuccess({
      github: ghRes.error ? null : ghRes.data,
      linkedin: liRes.error ? null : liRes.data,
      projects: projRes.error ? [] : projRes.data ?? [],
      githubOAuthConfigured: Boolean(
        process.env.GITHUB_OAUTH_CLIENT_ID && process.env.GITHUB_OAUTH_CLIENT_SECRET
      ),
      linkedinOAuthConfigured: Boolean(
        process.env.LINKEDIN_OAUTH_CLIENT_ID && process.env.LINKEDIN_OAUTH_CLIENT_SECRET
      ),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = transformSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please check the project details.", 400);
    }

    const input = parsed.data;
    let aiDescription = input.rawDescription.trim();
    try {
      const result = await runStructuredWorkflow({
        userId: user.id,
        workflow: "github_project_cv_polish",
        tier: "fast",
        systemPrompt: `Transform raw repository or LinkedIn project notes into a crisp, ATS-conscious CV description.
CRITICAL RULES:
- NEVER invent metrics, user counts, revenue, percentages, or technologies not stated.
- Keep it factual, clear, and action-led.
Return ONLY JSON: { "cvDescription": "...", "bullets": ["..."] }`,
        userPrompt: JSON.stringify(input),
        schema: cvProjectOutputSchema,
        timeoutMs: 25_000,
      });
      aiDescription = result.cvDescription || aiDescription;
    } catch {
      // Keep original text honestly if AI temporarily unavailable
    }

    const admin = createAdminClient();
    const { data: project, error } = await admin
      .from("imported_projects")
      .insert({
        user_id: user.id,
        source: input.source,
        name: input.projectName.trim(),
        raw_description: input.rawDescription.trim(),
        ai_cv_description: aiDescription,
        languages: input.languages,
        url: input.url?.trim() || null,
        include_in_cv: true,
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ project }, 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const { user } = await requireUser();
    const { searchParams } = new URL(request.url);
    const provider = searchParams.get("disconnect");
    const projectId = searchParams.get("projectId");
    const admin = createAdminClient();

    if (provider === "github") {
      await admin.from("github_connections").delete().eq("user_id", user.id);
      return jsonSuccess({ disconnected: "github" });
    }
    if (provider === "linkedin") {
      await admin.from("linkedin_connections").delete().eq("user_id", user.id);
      return jsonSuccess({ disconnected: "linkedin" });
    }
    if (projectId) {
      await admin
        .from("imported_projects")
        .delete()
        .eq("id", projectId)
        .eq("user_id", user.id);
      return jsonSuccess({ deleted: projectId });
    }
    throw new AppError("VALIDATION_ERROR", "Missing action parameter.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
