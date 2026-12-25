import { z } from "zod";
import {
  ROLE_PERMISSIONS,
  requireAdmin,
  writeAdminAuditLog,
  type AdminRole,
} from "@/lib/admin/require-admin";
import { createNotification } from "@/lib/notifications/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const roleSchema = z.enum([
  "super_admin",
  "admin",
  "moderator",
  "support",
  "content_manager",
  "marketing_manager",
]);

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_user_status"),
    targetUserId: z.string().uuid(),
    status: z.enum(["active", "suspended", "blocked", "banned"]),
    reason: z.string().min(3).max(500),
    expiresAt: z.string().datetime().nullable().optional(),
  }),
  z.object({
    action: z.literal("edit_user_profile"),
    targetUserId: z.string().uuid(),
    fullName: z.string().min(1).max(120).optional(),
    headline: z.string().max(160).optional(),
    reason: z.string().min(3).max(500),
  }),
  z.object({
    action: z.literal("grant_role"),
    targetUserId: z.string().uuid(),
    role: roleSchema,
    reason: z.string().min(3).max(500),
  }),
  z.object({
    action: z.literal("revoke_role"),
    targetUserId: z.string().uuid(),
    reason: z.string().min(3).max(500),
  }),
  z.object({
    action: z.literal("moderate_content"),
    contentType: z.enum(["post", "job", "ad"]),
    contentId: z.string().uuid(),
    operation: z.enum(["hide", "restore", "delete", "edit"]),
    editedText: z.string().max(5000).optional(),
    reason: z.string().min(3).max(500),
  }),
  z.object({
    action: z.literal("update_setting"),
    key: z.enum(["feature_flags", "moderation_policy", "christmas_campaign"]),
    value: z.record(z.unknown()),
    reason: z.string().min(3).max(500),
  }),
  z.object({
    action: z.literal("veto_decision"),
    pendingActionId: z.string().uuid(),
    decision: z.enum(["approve", "veto"]),
    decisionReason: z.string().min(3).max(500),
  }),
]);

async function executeUserStatusChange(
  adminClient: ReturnType<typeof import("@/lib/supabase/admin").createAdminClient>,
  actorId: string,
  targetUserId: string,
  status: "active" | "suspended" | "blocked" | "banned",
  reason: string,
  expiresAt?: string | null
) {
  const { data: prev } = await adminClient
    .from("profiles")
    .select("account_status, status_reason, status_expires_at")
    .eq("id", targetUserId)
    .maybeSingle();

  const { error } = await adminClient
    .from("profiles")
    .update({
      account_status: status,
      status_reason: status === "active" ? null : reason,
      status_expires_at: status === "active" ? null : expiresAt ?? null,
    })
    .eq("id", targetUserId);
  if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

  // Revoke active app sessions on suspend/block/ban
  if (status !== "active") {
    await adminClient
      .from("user_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", targetUserId)
      .is("revoked_at", null);
  }

  await createNotification({
    userId: targetUserId,
    category: "platform",
    title: status === "active" ? "Account reactivated" : `Account ${status}`,
    body:
      status === "active"
        ? "Your UpwardRole account access has been restored."
        : `Reason: ${reason}`,
    href: "/settings/help",
  });

  await writeAdminAuditLog({
    actorUserId: actorId,
    actionType: `user_status_${status}`,
    targetType: "user",
    targetId: targetUserId,
    reason,
    previousState: prev ?? null,
    newState: { account_status: status, status_reason: status === "active" ? null : reason },
    reversible: status !== "banned",
  });
}

async function executeRoleGrant(
  adminClient: ReturnType<typeof import("@/lib/supabase/admin").createAdminClient>,
  actorId: string,
  targetUserId: string,
  nextRole: AdminRole,
  reason: string
) {
  const { data: targetProfile } = await adminClient
    .from("profiles")
    .select("email")
    .eq("id", targetUserId)
    .maybeSingle();
  if (!targetProfile?.email) {
    throw new AppError("NOT_FOUND", "Target user profile not found.", 404);
  }

  const { data: prev } = await adminClient
    .from("admin_roles")
    .select("role")
    .eq("user_id", targetUserId)
    .maybeSingle();

  const { error } = await adminClient.from("admin_roles").upsert(
    {
      user_id: targetUserId,
      role: nextRole,
      granted_by_user_id: actorId,
      verified_email: targetProfile.email,
      reason,
    },
    { onConflict: "user_id" }
  );
  if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

  await createNotification({
    userId: targetUserId,
    category: "platform",
    title: "Administrator role updated",
    body: `You have been assigned the ${nextRole.replace(/_/g, " ")} role on UpwardRole.`,
    href: "/admin",
  });

  await writeAdminAuditLog({
    actorUserId: actorId,
    actionType: "admin_role_granted",
    targetType: "user",
    targetId: targetUserId,
    reason,
    previousState: prev ?? null,
    newState: { role: nextRole },
    reversible: false,
  });
}

async function executeRoleRevoke(
  adminClient: ReturnType<typeof import("@/lib/supabase/admin").createAdminClient>,
  actorId: string,
  targetUserId: string,
  reason: string
) {
  const { data: prev } = await adminClient
    .from("admin_roles")
    .select("role")
    .eq("user_id", targetUserId)
    .maybeSingle();
  if (!prev) return;

  await adminClient.from("admin_roles").delete().eq("user_id", targetUserId);
  await writeAdminAuditLog({
    actorUserId: actorId,
    actionType: "admin_role_revoked",
    targetType: "user",
    targetId: targetUserId,
    reason,
    previousState: prev,
    newState: { role: null },
    reversible: false,
  });
}

export async function POST(request: Request) {
  try {
    const { user, role, adminClient } = await requireAdmin();
    const raw = await request.json();
    const parsed = actionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please provide valid details and a reason.",
        400
      );
    }

    const d = parsed.data;
    const isSuperAdmin = role === "super_admin";

    // 1. Account Status (Suspend / Block / Ban / Reactivate)
    if (d.action === "update_user_status") {
      if (!ROLE_PERMISSIONS[role].has("suspend_users") && !ROLE_PERMISSIONS[role].has("ban_users")) {
        throw new AppError("FORBIDDEN", "Missing user moderation permission.", 403);
      }
      if (d.targetUserId === user.id && d.status !== "active") {
        throw new AppError("VALIDATION_ERROR", "You cannot suspend or ban your own account.", 400);
      }

      // Permanent bans initiated by non-super-admins MUST pass through the Veto / Approval Gate
      if (d.status === "banned" && !isSuperAdmin) {
        const { data: pending, error } = await adminClient
          .from("admin_pending_actions")
          .insert({
            requested_by_user_id: user.id,
            requested_by_role: role,
            action_type: "update_user_status",
            target_type: "user",
            target_id: d.targetUserId,
            proposed_payload: { status: d.status, expiresAt: d.expiresAt ?? null },
            reason: d.reason,
          })
          .select("*")
          .single();
        if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
        return jsonSuccess({ queuedForVeto: true, pendingAction: pending }, 202);
      }

      await executeUserStatusChange(
        adminClient,
        user.id,
        d.targetUserId,
        d.status,
        d.reason,
        d.expiresAt
      );
      return jsonSuccess({ updated: true, status: d.status });
    }

    // 2. Edit Permitted User Profile Fields
    if (d.action === "edit_user_profile") {
      if (!ROLE_PERMISSIONS[role].has("manage_users")) {
        throw new AppError("FORBIDDEN", "Missing manage_users permission.", 403);
      }
      const { data: prev } = await adminClient
        .from("profiles")
        .select("full_name, headline")
        .eq("id", d.targetUserId)
        .maybeSingle();

      const update: Record<string, unknown> = {};
      if (d.fullName !== undefined) update.full_name = d.fullName.trim();
      if (d.headline !== undefined) update.headline = d.headline.trim();

      await adminClient.from("profiles").update(update).eq("id", d.targetUserId);
      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "user_profile_edited",
        targetType: "user",
        targetId: d.targetUserId,
        reason: d.reason,
        previousState: prev ?? null,
        newState: update,
        reversible: true,
      });
      return jsonSuccess({ updated: true });
    }

    // 3. Grant / Change Admin Role
    if (d.action === "grant_role") {
      if (!isSuperAdmin) {
        // Non-super-admins cannot directly grant privileges — route to Super Admin Veto Queue
        const { data: pending, error } = await adminClient
          .from("admin_pending_actions")
          .insert({
            requested_by_user_id: user.id,
            requested_by_role: role,
            action_type: "grant_role",
            target_type: "user",
            target_id: d.targetUserId,
            proposed_payload: { role: d.role },
            reason: d.reason,
          })
          .select("*")
          .single();
        if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
        return jsonSuccess({ queuedForVeto: true, pendingAction: pending }, 202);
      }

      await executeRoleGrant(adminClient, user.id, d.targetUserId, d.role, d.reason);
      return jsonSuccess({ granted: true, role: d.role });
    }

    // 4. Revoke Admin Role
    if (d.action === "revoke_role") {
      if (d.targetUserId === user.id) {
        throw new AppError("VALIDATION_ERROR", "You cannot revoke your own Super Admin role.", 400);
      }
      if (!isSuperAdmin) {
        const { data: pending, error } = await adminClient
          .from("admin_pending_actions")
          .insert({
            requested_by_user_id: user.id,
            requested_by_role: role,
            action_type: "revoke_role",
            target_type: "user",
            target_id: d.targetUserId,
            proposed_payload: {},
            reason: d.reason,
          })
          .select("*")
          .single();
        if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
        return jsonSuccess({ queuedForVeto: true, pendingAction: pending }, 202);
      }

      await executeRoleRevoke(adminClient, user.id, d.targetUserId, d.reason);
      return jsonSuccess({ revoked: true });
    }

    // 5. Content Management (Posts, Jobs, Ads)
    if (d.action === "moderate_content") {
      if (!ROLE_PERMISSIONS[role].has("manage_content")) {
        throw new AppError("FORBIDDEN", "Missing manage_content permission.", 403);
      }
      const table =
        d.contentType === "post"
          ? "community_posts"
          : d.contentType === "job"
            ? "job_vacancies"
            : "advertising_campaigns";

      const { data: prev } = await adminClient
        .from(table)
        .select("*")
        .eq("id", d.contentId)
        .maybeSingle();

      let nextState: Record<string, unknown> = {};
      if (d.contentType === "post") {
        if (d.operation === "hide") nextState = { is_hidden: true };
        if (d.operation === "restore") nextState = { is_hidden: false, deleted_at: null };
        if (d.operation === "delete") nextState = { deleted_at: new Date().toISOString() };
        if (d.operation === "edit" && d.editedText !== undefined)
          nextState = { body: d.editedText.trim(), edited_by_admin: true };
      } else if (d.contentType === "job") {
        if (d.operation === "hide" || d.operation === "delete") nextState = { status: "closed" };
        if (d.operation === "restore") nextState = { status: "published" };
      } else {
        if (d.operation === "hide" || d.operation === "delete") nextState = { status: "paused" };
        if (d.operation === "restore") nextState = { status: "active" };
      }

      await adminClient.from(table).update(nextState).eq("id", d.contentId);
      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: `content_${d.contentType}_${d.operation}`,
        targetType: table,
        targetId: d.contentId,
        reason: d.reason,
        previousState: prev ? { status: prev.status, is_hidden: prev.is_hidden, body: prev.body } : null,
        newState: nextState,
        reversible: d.operation !== "edit",
      });
      return jsonSuccess({ updated: true });
    }

    // 6. Platform Feature Flags / Settings
    if (d.action === "update_setting") {
      if (!isSuperAdmin) {
        const { data: pending, error } = await adminClient
          .from("admin_pending_actions")
          .insert({
            requested_by_user_id: user.id,
            requested_by_role: role,
            action_type: "update_setting",
            target_type: "platform_setting",
            target_id: d.key,
            proposed_payload: d.value,
            reason: d.reason,
          })
          .select("*")
          .single();
        if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
        return jsonSuccess({ queuedForVeto: true, pendingAction: pending }, 202);
      }

      const { data: prev } = await adminClient
        .from("platform_settings")
        .select("value")
        .eq("key", d.key)
        .maybeSingle();

      await adminClient.from("platform_settings").upsert(
        {
          key: d.key,
          value: d.value,
          updated_by_user_id: user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: `setting_updated_${d.key}`,
        targetType: "platform_setting",
        targetId: d.key,
        reason: d.reason,
        previousState: prev ?? null,
        newState: { value: d.value },
        reversible: true,
      });
      return jsonSuccess({ updated: true });
    }

    // 7. Super Admin Veto / Approval Gate Decision
    if (d.action === "veto_decision") {
      if (!isSuperAdmin) {
        throw new AppError(
          "FORBIDDEN",
          "Only a Super Administrator can approve or veto pending critical actions.",
          403
        );
      }
      const { data: pending } = await adminClient
        .from("admin_pending_actions")
        .select("*")
        .eq("id", d.pendingActionId)
        .maybeSingle();
      if (!pending || pending.status !== "pending") {
        throw new AppError("NOT_FOUND", "Pending action not found or already decided.", 404);
      }

      const now = new Date().toISOString();
      if (d.decision === "veto") {
        await adminClient
          .from("admin_pending_actions")
          .update({
            status: "vetoed",
            decided_by_user_id: user.id,
            decision_reason: d.decisionReason,
            decided_at: now,
          })
          .eq("id", pending.id);

        await writeAdminAuditLog({
          actorUserId: user.id,
          actionType: "super_admin_vetoed",
          targetType: pending.target_type,
          targetId: pending.target_id,
          reason: d.decisionReason,
          previousState: { action_type: pending.action_type, proposed: pending.proposed_payload },
          newState: { status: "vetoed" },
          reversible: false,
        });
        return jsonSuccess({ status: "vetoed" });
      }

      // Approve & Execute
      const payload = (pending.proposed_payload ?? {}) as Record<string, unknown>;
      if (pending.action_type === "update_user_status" && pending.target_id) {
        await executeUserStatusChange(
          adminClient,
          user.id,
          pending.target_id,
          payload.status as "active" | "suspended" | "blocked" | "banned",
          pending.reason,
          payload.expiresAt as string | null | undefined
        );
      } else if (pending.action_type === "grant_role" && pending.target_id) {
        await executeRoleGrant(
          adminClient,
          user.id,
          pending.target_id,
          payload.role as AdminRole,
          pending.reason
        );
      } else if (pending.action_type === "revoke_role" && pending.target_id) {
        await executeRoleRevoke(adminClient, user.id, pending.target_id, pending.reason);
      } else if (pending.action_type === "update_setting" && pending.target_id) {
        await adminClient.from("platform_settings").upsert(
          {
            key: pending.target_id,
            value: payload,
            updated_by_user_id: user.id,
            updated_at: now,
          },
          { onConflict: "key" }
        );
      }

      await adminClient
        .from("admin_pending_actions")
        .update({
          status: "executed",
          decided_by_user_id: user.id,
          decision_reason: d.decisionReason,
          decided_at: now,
        })
        .eq("id", pending.id);

      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "super_admin_approved_executed",
        targetType: pending.target_type,
        targetId: pending.target_id,
        reason: d.decisionReason,
        newState: { status: "executed", action_type: pending.action_type },
        reversible: false,
      });

      return jsonSuccess({ status: "executed" });
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported admin governance action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
