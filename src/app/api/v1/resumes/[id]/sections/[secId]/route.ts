import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { patchSectionSchema } from "@/lib/resume/schemas";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; secId: string }> }
) {
  try {
    const { id: resumeId, secId } = await context.params;
    if (!uuidSchema.safeParse(resumeId).success || !uuidSchema.safeParse(secId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchSectionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid section update.", 400);
    }

    const { data: resume } = await supabase
      .from("resumes")
      .select("id, revision, is_locked")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);
    if (resume.is_locked) {
      throw new AppError("CONFLICT", "This version is locked.", 409);
    }
    if (resume.revision !== parsed.data.expectedRevision) {
      throw new AppError(
        "CONFLICT",
        "This resume changed in another tab. Reload to avoid overwriting edits.",
        409
      );
    }

    const update: Record<string, unknown> = { review_status: "confirmed" };
    if (parsed.data.heading !== undefined) update.heading = parsed.data.heading.trim();
    if (parsed.data.content !== undefined) update.content = parsed.data.content;
    if (parsed.data.isVisible !== undefined) update.is_visible = parsed.data.isVisible;
    if (parsed.data.sortOrder !== undefined) update.sort_order = parsed.data.sortOrder;

    const { data: section, error } = await supabase
      .from("resume_sections")
      .update(update)
      .eq("id", secId)
      .eq("resume_id", resumeId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !section) {
      throw new AppError("NOT_FOUND", "Section not found.", 404);
    }

    const { data: bumped } = await supabase
      .from("resumes")
      .update({ revision: resume.revision + 1 })
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .select("revision")
      .single();

    return jsonSuccess({ section, revision: bumped?.revision ?? resume.revision + 1 });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; secId: string }> }
) {
  try {
    const { id: resumeId, secId } = await context.params;
    if (!uuidSchema.safeParse(resumeId).success || !uuidSchema.safeParse(secId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: resume } = await supabase
      .from("resumes")
      .select("id, revision, is_locked")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);
    if (resume.is_locked) {
      throw new AppError("CONFLICT", "Cannot delete a section from a locked version.", 409);
    }

    await supabase
      .from("resume_sections")
      .delete()
      .eq("id", secId)
      .eq("resume_id", resumeId)
      .eq("user_id", user.id);

    await supabase
      .from("resumes")
      .update({ revision: resume.revision + 1 })
      .eq("id", resumeId)
      .eq("user_id", user.id);

    return jsonSuccess({ deleted: true, revision: resume.revision + 1 });
  } catch (err) {
    return jsonError(err);
  }
}
