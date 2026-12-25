import "server-only";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError } from "@/lib/errors";

export const BOOTSTRAP_ELIGIBLE_ADMIN_EMAILS = new Set([
  "dammyadeniye@gmail.com",
  "damiadeniye@gmail.com",
]);

export type AdminRole = "super_admin" | "moderator" | "support";

export interface VerifiedAdmin {
  userId: string;
  email: string;
  role: AdminRole;
}

/**
 * Checks strictly against `public.admin_roles` (server-side RBAC).
 * NEVER grants admin access solely from an email string.
 */
export async function getAdminRoleForUser(userId: string): Promise<AdminRole | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("admin_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data) return null;
    return data.role as AdminRole;
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<{
  user: Awaited<ReturnType<typeof requireUser>>["user"];
  role: AdminRole;
  adminClient: ReturnType<typeof createAdminClient>;
}> {
  const { user } = await requireUser();
  const role = await getAdminRoleForUser(user.id);
  if (!role) {
    throw new AppError(
      "FORBIDDEN",
      "Administrator privileges are required to access this resource.",
      403
    );
  }
  return { user, role, adminClient: createAdminClient() };
}

export async function writeAdminAuditLog(params: {
  actorUserId: string;
  actionType: string;
  targetType: string;
  targetId?: string | null;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
  reversible?: boolean;
}) {
  const admin = createAdminClient();
  await admin.from("admin_audit_logs").insert({
    actor_user_id: params.actorUserId,
    action_type: params.actionType,
    target_type: params.targetType,
    target_id: params.targetId ?? null,
    previous_state: params.previousState ?? null,
    new_state: params.newState ?? null,
    reversible: Boolean(params.reversible),
  });
}
