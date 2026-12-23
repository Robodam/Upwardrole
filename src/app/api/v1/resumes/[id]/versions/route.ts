import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { createVersionSnapshotSchema } from "@/lib/resume/schemas";
import { getNextResumeVersion } from "@/lib/resume/server-helpers";

const uuidSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: resumeId } = await context.params;
    if (!uuidSchema.safeParse(resumeId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json().catch(() => ({}));
    const parsed = createVersionSnapshotSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid snapshot options.", 400);
    }

    const { data: current } = await supabase
      .from("resumes")
      .select("*")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!current) throw new AppError("NOT_FOUND", "Resume not found.", 404);

    // Lock current version as immutable snapshot
    await supabase
      .from("resumes")
      .update({
        is_locked: true,
        title: parsed.data.snapshotTitle?.trim() || current.title,
      })
      .eq("id", resumeId)
      .eq("user_id", user.id);

    const nextVersion = await getNextResumeVersion(
      supabase,
      user.id,
      current.application_id
    );

    const { data: newDraft, error } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        application_id: current.application_id,
        parent_resume_id: current.id,
        version_number: nextVersion,
        title: `${current.title.replace(/\s*v\d+$/i, "")} v${nextVersion}`,
        template_id: current.template_id,
        target_region: current.target_region,
        region_snapshot: current.region_snapshot,
        style_options: current.style_options,
        is_locked: false,
        is_primary: true,
        revision: 1,
      })
      .select("*")
      .single();

    if (error || !newDraft) {
      throw new AppError("INTERNAL_ERROR", error?.message ?? "Snapshot failed.", 500);
    }

    const { data: sourceSections } = await supabase
      .from("resume_sections")
      .select("*")
      .eq("resume_id", resumeId)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });

    if (sourceSections?.length) {
      await supabase.from("resume_sections").insert(
        sourceSections.map((s) => ({
          user_id: user.id,
          resume_id: newDraft.id,
          section_type: s.section_type,
          heading: s.heading,
          content: s.content ?? {},
          source_refs: s.source_refs ?? [],
          sort_order: s.sort_order,
          is_visible: s.is_visible,
          origin: s.origin,
          review_status: s.review_status,
        }))
      );
    }

    return jsonSuccess({ lockedVersionId: resumeId, newDraft }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
