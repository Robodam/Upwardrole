import { AppError } from "@/lib/errors";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export type SupportedMime =
  | "application/pdf"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // PK..

function startsWithBytes(buffer: Uint8Array, prefix: number[]): boolean {
  if (buffer.length < prefix.length) return false;
  return prefix.every((byte, idx) => buffer[idx] === byte);
}

/**
 * Validates file signature (magic bytes) rather than trusting file extension
 * or client-supplied Content-Type alone.
 */
export function detectValidatedFileType(
  buffer: Uint8Array
): { mimeType: SupportedMime; ext: "pdf" | "docx" } {
  if (startsWithBytes(buffer, PDF_MAGIC)) {
    return { mimeType: "application/pdf", ext: "pdf" };
  }
  if (startsWithBytes(buffer, ZIP_MAGIC)) {
    return {
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ext: "docx",
    };
  }
  throw new AppError(
    "UNSUPPORTED_FILE_TYPE",
    "Please upload a valid text-based PDF or DOCX file.",
    400
  );
}
