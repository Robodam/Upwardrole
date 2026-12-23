import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { MAX_UPLOAD_BYTES, parseCvBuffer } from "@/lib/documents/parser";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Please attach a PDF or DOCX file.", 400);
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new AppError("FILE_TOO_LARGE", "File exceeds the 5 MB upload limit.", 413);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);

    const parsed = await parseCvBuffer(buffer);
    const storagePath = `${user.id}/${crypto.randomUUID()}.${parsed.ext}`;

    const { error: uploadError } = await supabase.storage
      .from("cv-uploads")
      .upload(storagePath, buffer, {
        contentType: parsed.mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new AppError(
        "INTERNAL_ERROR",
        `Could not store uploaded file: ${uploadError.message}`,
        500,
        { retryable: true }
      );
    }

    const { data: fileRecord, error: dbError } = await supabase
      .from("uploaded_files")
      .insert({
        user_id: user.id,
        bucket: "cv-uploads",
        storage_path: storagePath,
        original_filename: file.name.slice(0, 180),
        mime_type: parsed.mimeType,
        size_bytes: file.size,
        purpose: "cv_import",
        extracted_text: parsed.text,
        parse_status: "parsed",
      })
      .select("id, original_filename, size_bytes, parse_status, created_at")
      .single();

    if (dbError) {
      throw new AppError("INTERNAL_ERROR", dbError.message, 500, { retryable: true });
    }

    return jsonSuccess(
      {
        file: fileRecord,
        extractedLength: parsed.text.length,
        truncated: parsed.truncated,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
