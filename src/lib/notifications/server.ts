import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export type NotificationCategory =
  | "employment"
  | "profile"
  | "networking"
  | "content"
  | "subscription"
  | "platform";

export async function createNotification(params: {
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    const admin = createAdminClient();
    await admin.from("user_notifications").insert({
      user_id: params.userId,
      category: params.category,
      title: params.title.slice(0, 140),
      body: params.body.slice(0, 500),
      href: params.href ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-blocking if migration 0006 hasn't been applied yet
  }
}
