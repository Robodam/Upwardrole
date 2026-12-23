import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const deleteSchema = z.object({
  confirmation: z.literal("DELETE"),
});

export async function DELETE(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json().catch(() => ({}));
    const parsed = deleteSchema.safeParse(raw);

    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        'Please confirm deletion by sending { "confirmation": "DELETE" }.',
        400
      );
    }

    const admin = createAdminClient();

    // Clean up private storage objects first
    for (const bucket of ["cv-uploads", "resume-exports"] as const) {
      const { data: files } = await admin.storage.from(bucket).list(user.id, { limit: 100 });
      if (files && files.length > 0) {
        const paths = files.map((f) => `${user.id}/${f.name}`);
        await admin.storage.from(bucket).remove(paths);
      }
    }

    // Deleting auth.users cascades cleanly to profiles and all user-owned tables
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
