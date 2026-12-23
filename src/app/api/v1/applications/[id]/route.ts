import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { patchApplicationSchema } from "@/lib/applications/schemas";
import { computeJdHash } from "@/lib/applications/hash";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();

    const { data: application, error } = await supabase
      .from("applications")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error || !application) {
      throw new AppError("NOT_FOUND", "Application not found.", 404);
    }

    const [reqRes, matchRes, resumeRes, interviewRes] = await Promise.all([
      supabase
        .from("job_requirements")
        .select("*")
        .eq("application_id", id)
        .eq("user_id", user.id)
        .order("priority", { ascending: true })
        .order("sort_order", { ascending: true }),
      supabase
        .from("evidence_matches")
        .select("*")
        .eq("application_id", id)
        .eq("user_id", user.id),
      supabase
        .from("resumes")
        .select("id, version_number, title, template_id, target_region, is_locked, updated_at, last_exported_at")
        .eq("application_id", id)
        .eq("user_id", user.id)
        .order("version_number", { ascending: false }),
      supabase
        .from("interview_sessions")
        .select("id, job_title, status, completed_at, created_at")
        .eq("application_id", id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

    return jsonSuccess({
      application,
      requirements: reqRes.data ?? [],
      evidenceMatches: matchRes.data ?? [],
      resumes: resumeRes.data ?? [],
      interviewSessions: interviewRes.data ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchApplicationSchema.safeParse(raw);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application fields.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const input = parsed.data;
    const update: Record<string, unknown> = {
      last_activity_at: new Date().toISOString(),
    };

    if (input.jobTitle !== undefined) update.job_title = input.jobTitle.trim();
    if (input.companyName !== undefined)
      update.company_name = input.companyName?.trim() || null;
    if (input.jobDescription !== undefined) {
      update.job_description = input.jobDescription;
      update.jd_hash = input.jobDescription.trim()
        ? computeJdHash(input.jobDescription)
        : null;
    }
    if (input.jobUrl !== undefined) update.job_url = input.jobUrl?.trim() || null;
    if (input.targetRegion !== undefined) update.target_region = input.targetRegion;
    if (input.regionOverrides !== undefined)
      update.region_overrides = input.regionOverrides;
    if (input.experienceLevel !== undefined)
      update.experience_level = input.experienceLevel;
    if (input.status !== undefined) {
      update.status = input.status;
      if (input.status === "applied") update.applied_at = new Date().toISOString();
      if (input.status === "archived") update.archived_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from("applications")
      .update(update)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError("NOT_FOUND", "Application not found.", 404);
    }

    return jsonSuccess({ application: data });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { error } = await supabase
      .from("applications")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
