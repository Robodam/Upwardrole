import "server-only";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import { AppError } from "@/lib/errors";
import {
  MAX_UPLOAD_BYTES,
  detectValidatedFileType,
  type SupportedMime,
} from "@/lib/documents/file-type";

export { MAX_UPLOAD_BYTES, detectValidatedFileType, type SupportedMime };
export const MAX_EXTRACTED_CHARS = 40_000;

function sanitizeExtractedText(raw: string): {
  text: string;
  truncated: boolean;
} {
  const cleaned = raw
    .replace(/\u0000/g, "")
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned.length > MAX_EXTRACTED_CHARS) {
    return {
      text: cleaned.slice(0, MAX_EXTRACTED_CHARS),
      truncated: true,
    };
  }
  return { text: cleaned, truncated: false };
}

export async function parseCvBuffer(buffer: Uint8Array): Promise<{
  text: string;
  mimeType: SupportedMime;
  ext: "pdf" | "docx";
  truncated: boolean;
}> {
  if (buffer.byteLength === 0) {
    throw new AppError("PARSE_FAILED", "The uploaded file is empty.", 400);
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new AppError(
      "FILE_TOO_LARGE",
      "File exceeds the 5 MB upload limit.",
      413
    );
  }

  const { mimeType, ext } = detectValidatedFileType(buffer);
  let rawText = "";

  try {
    if (ext === "pdf") {
      const { text } = await extractText(new Uint8Array(buffer), {
        mergePages: true,
      });
      rawText = Array.isArray(text) ? text.join("\n\n") : String(text ?? "");
    } else {
      const result = await mammoth.extractRawText({
        buffer: Buffer.from(buffer),
      });
      rawText = result.value ?? "";
    }
  } catch {
    throw new AppError(
      "PARSE_FAILED",
      "Could not read this document. If it is password-protected or corrupted, please paste your CV text instead.",
      422
    );
  }

  const { text, truncated } = sanitizeExtractedText(rawText);

  if (text.length < 30) {
    throw new AppError(
      "PARSE_FAILED",
      "This file appears to contain little or no selectable text (for example, a scanned image PDF). Please upload a text-based PDF/DOCX or paste your CV text.",
      422
    );
  }

  return { text, mimeType, ext, truncated };
}
