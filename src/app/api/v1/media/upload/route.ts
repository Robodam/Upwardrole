import { randomBytes } from "crypto";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const BUCKET = "public-media";

const ALLOWED_MIME: Record<string, { kind: "image" | "video" | "document"; ext: string; maxBytes: number }> = {
  "image/jpeg": { kind: "image", ext: "jpg", maxBytes: 15 * 1024 * 1024 },
  "image/png": { kind: "image", ext: "png", maxBytes: 15 * 1024 * 1024 },
  "image/webp": { kind: "image", ext: "webp", maxBytes: 15 * 1024 * 1024 },
  "image/gif": { kind: "image", ext: "gif", maxBytes: 15 * 1024 * 1024 },
  "video/mp4": { kind: "video", ext: "mp4", maxBytes: 50 * 1024 * 1024 },
  "video/webm": { kind: "video", ext: "webm", maxBytes: 50 * 1024 * 1024 },
  "video/quicktime": { kind: "video", ext: "mov", maxBytes: 50 * 1024 * 1024 },
  "application/pdf": { kind: "document", ext: "pdf", maxBytes: 15 * 1024 * 1024 },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    kind: "document",
    ext: "docx",
    maxBytes: 15 * 1024 * 1024,
  },
};

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") ?? "general");
    const folder = ["avatars", "community", "messages", "ads", "general"].includes(folderRaw)
      ? folderRaw
      : "general";

    if (!(file instanceof File)) {
      throw new AppError("VALIDATION_ERROR", "Please select a file to upload.", 400);
    }

    const meta = ALLOWED_MIME[file.type];
    if (!meta) {
      throw new AppError(
        "UNSUPPORTED_FILE_TYPE",
        "Supported files: JPG, PNG, WEBP, GIF images, MP4/WEBM/MOV videos, or PDF/DOCX documents.",
        400
      );
    }

    if (file.size > meta.maxBytes) {
      throw new AppError(
        "FILE_TOO_LARGE",
        `File exceeds maximum size of ${Math.round(meta.maxBytes / (1024 * 1024))} MB.`,
        400
      );
    }

    if (folder === "avatars" && meta.kind !== "image") {
      throw new AppError("VALIDATION_ERROR", "Profile pictures must be an image file.", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storagePath = `${user.id}/${folder}/${Date.now()}-${randomBytes(4).toString("hex")}.${meta.ext}`;

    const admin = createAdminClient();
    const { error: uploadErr } = await admin.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      // Auto-create bucket on first upload if migration 0007 wasn't run yet
      if (/bucket.*not found/i.test(uploadErr.message)) {
        await admin.storage.createBucket(BUCKET, {
          public: true,
          fileSizeLimit: 52_428_800,
        });
        const retry = await admin.storage.from(BUCKET).upload(storagePath, buffer, {
          contentType: file.type,
          upsert: false,
        });
        if (retry.error) {
          throw new AppError("INTERNAL_ERROR", retry.error.message, 500);
        }
      } else {
        throw new AppError("INTERNAL_ERROR", uploadErr.message, 500);
      }
    }

    const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(storagePath);

    return jsonSuccess(
      {
        url: pub.publicUrl,
        mediaType: meta.kind,
        filename: file.name,
        sizeBytes: file.size,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
