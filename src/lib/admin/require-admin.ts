import "server-only";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError } from "@/lib/errors";

export const BOOTSTRAP_ELIGIBLE_ADMIN_EMAILS = new Set([
  "dammyadeniye@gmail.com",
  "damiadeniye@gmail.com",
]);

export type AdminRole =
  | "super_admin"
  | "admin"
  | "moderator"
  | "support"
  | "content_manager"
  | "marketing_manager";

export type AdminPermission =
  | "view_analytics"
  | "manage_users"
  | "suspend_users"
  | "ban_users"
  | "manage_content"
  | "resolve_reports"
  | "manage_roles"
  | "manage_settings"
  | "publish_announcements"
  | "manage_campaigns"
  | "veto_actions"
  | "view_audit_logs"
  | "undo_actions"
  | "view_feedback"
  | "export_feedback";

export const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  super_admin: new Set([
    "view_analytics",
    "manage_users",
    "suspend_users",
    "ban_users",
    "manage_content",
    "resolve_reports",
    "manage_roles",
    "manage_settings",
    "publish_announcements",
    "manage_campaigns",
    "veto_actions",
    "view_audit_logs",
    "undo_actions",
    "view_feedback",
    "export_feedback",
  ]),
  admin: new Set([
    "view_analytics",
    "manage_users",
    "suspend_users",
    "manage_content",
    "resolve_reports",
    "publish_announcements",
    "manage_campaigns",
    "view_audit_logs",
    "undo_actions",
    "view_feedback",
    "export_feedback",
  ]),
  moderator: new Set([
    "view_analytics",
    "suspend_users",
    "manage_content",
    "resolve_reports",
    "view_audit_logs",
  ]),
  support: new Set(["view_analytics", "manage_users", "resolve_reports", "view_feedback"]),
  content_manager: new Set(["view_analytics", "manage_content", "publish_announcements"]),
  marketing_manager: new Set(["view_analytics", "manage_campaigns", "publish_announcements"]),
};

export function hasAdminPermission(role: AdminRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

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

export async function requireAdmin(permission?: AdminPermission): Promise<{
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
  if (permission && !hasAdminPermission(role, permission)) {
    throw new AppError(
      "FORBIDDEN",
      `Your role (${role}) does not have permission for this action.`,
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
  reason?: string | null;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
  reversible?: boolean;
}) {
  const admin = createAdminClient();
  const { error } = await admin.from("admin_audit_logs").insert({
    actor_user_id: params.actorUserId,
    action_type: params.actionType,
    target_type: params.targetType,
    target_id: params.targetId ?? null,
    reason: params.reason ?? null,
    previous_state: params.previousState ?? null,
    new_state: params.newState ?? null,
    reversible: Boolean(params.reversible),
  });
  // Graceful fallback if migration 0008 hasn't added `reason` column yet
  if (error?.code === "42703") {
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
}
