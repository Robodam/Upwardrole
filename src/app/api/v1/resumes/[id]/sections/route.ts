import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { addSectionSchema } from "@/lib/resume/schemas";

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
    const raw = await request.json();
    const parsed = addSectionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid section fields.", 400);
    }

    const { data: resume } = await supabase
      .from("resumes")
      .select("id, revision, is_locked")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);
    if (resume.is_locked) {
      throw new AppError("CONFLICT", "Cannot modify a locked version.", 409);
    }

    const { count } = await supabase
      .from("resume_sections")
      .select("id", { count: "exact", head: true })
      .eq("resume_id", resumeId)
      .eq("user_id", user.id);

    const { data: section, error } = await supabase
      .from("resume_sections")
      .insert({
        user_id: user.id,
        resume_id: resumeId,
        section_type: parsed.data.sectionType,
        heading: parsed.data.heading.trim(),
        content: parsed.data.content,
        sort_order: count ?? 0,
        is_visible: true,
        origin: "user_entered",
        review_status: "confirmed",
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    await supabase
      .from("resumes")
      .update({ revision: resume.revision + 1 })
      .eq("id", resumeId)
      .eq("user_id", user.id);

    return jsonSuccess({ section, revision: resume.revision + 1 }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
