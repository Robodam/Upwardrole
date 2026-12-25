import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const patchSchema = z.object({
  action: z.enum(["mark_read", "mark_all_read"]),
  id: z.string().uuid().optional(),
});

export async function GET(request: Request) {
  try {
    const { user } = await requireUser();
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const admin = createAdminClient();

    let query = admin
      .from("user_notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(60);

    if (category && category !== "all") {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (error) {
      if (error.code === "42P01") {
        return jsonSuccess({ notifications: [], unreadCount: 0, migrationPending: true });
      }
      throw new AppError("INTERNAL_ERROR", error.message, 500);
    }

    const list = data ?? [];
    const unreadCount = list.filter((n) => !n.is_read).length;
    return jsonSuccess({ notifications: list, unreadCount });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid notification action.", 400);
    }

    const admin = createAdminClient();
    if (parsed.data.action === "mark_all_read") {
      await admin
        .from("user_notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
      return jsonSuccess({ updated: true });
    }

    if (!parsed.data.id) {
      throw new AppError("VALIDATION_ERROR", "Notification ID is required.", 400);
    }

    await admin
      .from("user_notifications")
      .update({ is_read: true })
      .eq("id", parsed.data.id)
      .eq("user_id", user.id);

    return jsonSuccess({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
