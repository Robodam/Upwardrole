import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { buildResumeAstFromRows } from "@/lib/documents/ast";
import { renderResumeToPdfBuffer } from "@/lib/documents/pdf/render-pdf";
import { renderResumeToDocxBuffer } from "@/lib/documents/docx/render-docx";
import { resolveRegionConfig } from "@/lib/regional/regions";
import { exportResumeSchema } from "@/lib/resume/schemas";
import { assertFeatureAccess } from "@/lib/entitlements/service";
import type { RegionCode } from "@/types/domain";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();

function safeSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "resume"
  );
}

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
    const parsed = exportResumeSchema.safeParse(raw);
    const format = parsed.success ? parsed.data.format : "pdf";
    if (format === "docx") {
      await assertFeatureAccess(user.id, "docx_export");
    }

    const { data: resume } = await supabase
      .from("resumes")
      .select("*")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);

    const { data: sections } = await supabase
      .from("resume_sections")
      .select("*")
      .eq("resume_id", resumeId)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true });

    const region = resolveRegionConfig(
      resume.target_region as RegionCode,
      resume.region_snapshot ?? undefined
    );
    const ast = buildResumeAstFromRows(resume, sections ?? [], region);

    const isDocx = format === "docx";
    const fileBytes = isDocx
      ? await renderResumeToDocxBuffer(ast)
      : await renderResumeToPdfBuffer(ast);

    const contentType = isDocx
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : "application/pdf";
    const ext = isDocx ? "docx" : "pdf";

    const timestamp = Date.now();
    const storagePath = `${user.id}/${resumeId}/v${resume.version_number}-${timestamp}.${ext}`;
    const downloadName = `${safeSlug(ast.contact.fullName)}-${region.docTerm.toLowerCase()}-v${resume.version_number}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("resume-exports")
      .upload(storagePath, fileBytes, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      throw new AppError("INTERNAL_ERROR", uploadError.message, 500, { retryable: true });
    }

    const { data: fileRow } = await supabase
      .from("uploaded_files")
      .insert({
        user_id: user.id,
        bucket: "resume-exports",
        storage_path: storagePath,
        original_filename: downloadName,
        mime_type: contentType,
        size_bytes: fileBytes.byteLength,
        purpose: isDocx ? "export_docx" : "export_pdf",
        parse_status: "parsed",
      })
      .select("id")
      .single();

    await supabase.from("resume_exports").insert({
      user_id: user.id,
      resume_id: resumeId,
      format,
      file_id: fileRow?.id ?? null,
      version_number: resume.version_number,
      resume_revision: resume.revision,
    });

    await supabase
      .from("resumes")
      .update({ last_exported_at: new Date().toISOString() })
      .eq("id", resumeId)
      .eq("user_id", user.id);

    const { data: signed, error: signError } = await supabase.storage
      .from("resume-exports")
      .createSignedUrl(storagePath, 180, { download: downloadName });

    if (signError || !signed?.signedUrl) {
      throw new AppError("INTERNAL_ERROR", "Could not generate download link.", 500);
    }

    return jsonSuccess({
      format,
      filename: downloadName,
      sizeBytes: fileBytes.byteLength,
      signedUrl: signed.signedUrl,
    });
  } catch (err) {
    return jsonError(err);
  }
}
