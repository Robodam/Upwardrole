import { z } from "zod";
import {
  ROLE_PERMISSIONS,
  requireAdmin,
  writeAdminAuditLog,
} from "@/lib/admin/require-admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("resolve_report"),
    reportId: z.string().uuid(),
    status: z.enum(["under_review", "actioned", "dismissed"]),
    note: z.string().max(500).optional().default(""),
  }),
  z.object({
    action: z.literal("publish_announcement"),
    title: z.string().min(3).max(120),
    body: z.string().min(5).max(1500),
    category: z.enum(["feature", "maintenance", "security", "update"]).default("feature"),
  }),
  z.object({
    action: z.literal("create_campaign"),
    name: z.string().min(2).max(100),
    headline: z.string().min(2).max(120),
    message: z.string().min(3).max(400),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    isActive: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("undo_log"),
    auditLogId: z.string().uuid(),
  }),
]);

export async function GET() {
  try {
    const { role, adminClient } = await requireAdmin("view_analytics");

    const [
      usersCount,
      subsCount,
      appsCount,
      jobsCount,
      reportsRes,
      feedbackRes,
      ticketsRes,
      logsRes,
      campaignsRes,
      announcementsRes,
      profilesRes,
      rolesRes,
      postsRes,
      vacanciesRes,
      adsRes,
      pendingRes,
      settingsRes,
    ] = await Promise.all([
      adminClient.from("profiles").select("id", { count: "exact", head: true }),
      adminClient.from("subscriptions").select("user_id, plan_tier, status"),
      adminClient.from("applications").select("id", { count: "exact", head: true }),
      adminClient.from("job_vacancies").select("id", { count: "exact", head: true }),
      adminClient.from("moderation_reports").select("*").order("created_at", { ascending: false }).limit(40),
      adminClient.from("feedback_submissions").select("*").order("created_at", { ascending: false }).limit(30),
      adminClient.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(30),
      adminClient.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(50),
      adminClient.from("seasonal_campaigns").select("*").order("start_date", { ascending: false }).limit(20),
      adminClient.from("platform_announcements").select("*").order("created_at", { ascending: false }).limit(20),
      adminClient.from("profiles").select("id, full_name, email, avatar_url, headline, account_status, status_reason, created_at").order("created_at", { ascending: false }).limit(60),
      adminClient.from("admin_roles").select("user_id, role, verified_email, granted_at, granted_by_user_id"),
      adminClient.from("community_posts").select("id, author_user_id, body, post_type, status, is_hidden, deleted_at, created_at").order("created_at", { ascending: false }).limit(40),
      adminClient.from("job_vacancies").select("id, title, company_name, status, location, created_at").order("created_at", { ascending: false }).limit(40),
      adminClient.from("advertising_campaigns").select("id, name, title, status, impressions, clicks, created_at").order("created_at", { ascending: false }).limit(40),
      adminClient.from("admin_pending_actions").select("*").order("created_at", { ascending: false }).limit(40),
      adminClient.from("platform_settings").select("*"),
    ]);

    // Graceful fallback if migration 0008 hasn't added new columns to profiles / posts
    let usersList: Array<Record<string, unknown>> = profilesRes.data ?? [];
    if (profilesRes.error?.code === "42703") {
      const fb = await adminClient
        .from("profiles")
        .select("id, full_name, email, avatar_url, headline, created_at")
        .order("created_at", { ascending: false })
        .limit(60);
      usersList = (fb.data ?? []).map((u) => ({ ...u, account_status: "active", status_reason: null }));
    }

    let postsList: Array<Record<string, unknown>> = postsRes.data ?? [];
    if (postsRes.error?.code === "42703") {
      const fb = await adminClient
        .from("community_posts")
        .select("id, author_user_id, body, post_type, status, created_at")
        .order("created_at", { ascending: false })
        .limit(40);
      postsList = (fb.data ?? []).map((p) => ({ ...p, is_hidden: false, deleted_at: null }));
    }

    const subs = subsCount.data ?? [];
    const subMap = new Map(subs.map((s) => [s.user_id, s]));
    const roleMap = new Map((rolesRes.data ?? []).map((r) => [r.user_id, r.role]));

    const tierCounts = {
      free: subs.filter((s) => s.plan_tier === "free").length,
      pro: subs.filter((s) => s.plan_tier === "pro").length,
      premium: subs.filter((s) => s.plan_tier === "premium").length,
      trialing: subs.filter((s) => s.status === "trialing").length,
    };

    const users = usersList.map((u) => ({
      ...u,
      planTier: subMap.get(u.id as string)?.plan_tier ?? "free",
      adminRole: roleMap.get(u.id as string) ?? null,
    }));

    return jsonSuccess({
      role,
      permissions: Array.from(ROLE_PERMISSIONS[role] ?? []),
      analytics: {
        totalUsers: usersCount.count ?? users.length,
        totalApplications: appsCount.count ?? 0,
        totalVacancies: jobsCount.count ?? 0,
        tierCounts,
      },
      users,
      adminRoles: rolesRes.data ?? [],
      content: {
        posts: postsList,
        vacancies: vacanciesRes.data ?? [],
        ads: adsRes.data ?? [],
      },
      pendingActions: pendingRes.error?.code === "42P01" ? [] : pendingRes.data ?? [],
      platformSettings: settingsRes.error?.code === "42P01" ? [] : settingsRes.data ?? [],
      reports: reportsRes.data ?? [],
      feedback: feedbackRes.data ?? [],
      tickets: ticketsRes.data ?? [],
      auditLogs: logsRes.data ?? [],
      campaigns: campaignsRes.data ?? [],
      announcements: announcementsRes.data ?? [],
      migration0008Pending: pendingRes.error?.code === "42P01",
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user, role, adminClient } = await requireAdmin();
    const raw = await request.json();
    const parsed = adminActionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid admin action payload.", 400);
    }

    const d = parsed.data;

    if (d.action === "resolve_report") {
      if (!ROLE_PERMISSIONS[role].has("resolve_reports")) {
        throw new AppError("FORBIDDEN", "Missing resolve_reports permission.", 403);
      }
      const { data: prev } = await adminClient
        .from("moderation_reports")
        .select("status, resolution_note")
        .eq("id", d.reportId)
        .maybeSingle();

      await adminClient
        .from("moderation_reports")
        .update({
          status: d.status,
          resolution_note: d.note.trim() || null,
          resolved_by_user_id: user.id,
        })
        .eq("id", d.reportId);

      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "moderation_report_resolved",
        targetType: "moderation_report",
        targetId: d.reportId,
        reason: d.note.trim() || null,
        previousState: prev ?? null,
        newState: { status: d.status, resolution_note: d.note.trim() || null },
        reversible: true,
      });

      return jsonSuccess({ updated: true });
    }

    if (d.action === "publish_announcement") {
      if (!ROLE_PERMISSIONS[role].has("publish_announcements")) {
        throw new AppError("FORBIDDEN", "Missing publish_announcements permission.", 403);
      }
      const { data, error } = await adminClient
        .from("platform_announcements")
        .insert({
          title: d.title.trim(),
          body: d.body.trim(),
          category: d.category,
          published: true,
          created_by_user_id: user.id,
        })
        .select("*")
        .single();
      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "announcement_published",
        targetType: "platform_announcement",
        targetId: data.id,
        newState: { title: data.title, category: data.category },
        reversible: false,
      });
      return jsonSuccess({ announcement: data }, 201);
    }

    if (d.action === "create_campaign") {
      if (!ROLE_PERMISSIONS[role].has("manage_campaigns")) {
        throw new AppError("FORBIDDEN", "Missing manage_campaigns permission.", 403);
      }
      const { data, error } = await adminClient
        .from("seasonal_campaigns")
        .insert({
          name: d.name.trim(),
          headline: d.headline.trim(),
          message: d.message.trim(),
          start_date: d.startDate,
          end_date: d.endDate,
          is_active: d.isActive,
        })
        .select("*")
        .single();
      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "seasonal_campaign_created",
        targetType: "seasonal_campaign",
        targetId: data.id,
        newState: { name: data.name },
        reversible: false,
      });
      return jsonSuccess({ campaign: data }, 201);
    }

    if (d.action === "undo_log") {
      if (!ROLE_PERMISSIONS[role].has("undo_actions")) {
        throw new AppError("FORBIDDEN", "Missing undo_actions permission.", 403);
      }
      const { data: log } = await adminClient
        .from("admin_audit_logs")
        .select("*")
        .eq("id", d.auditLogId)
        .maybeSingle();
      if (!log || !log.reversible || log.reverted_at) {
        throw new AppError("VALIDATION_ERROR", "This action cannot be undone.", 400);
      }

      if (log.target_type === "moderation_report" && log.target_id && log.previous_state) {
        await adminClient
          .from("moderation_reports")
          .update(log.previous_state as Record<string, unknown>)
          .eq("id", log.target_id);
      } else if (log.target_type === "user" && log.target_id && log.previous_state) {
        await adminClient
          .from("profiles")
          .update(log.previous_state as Record<string, unknown>)
          .eq("id", log.target_id);
      } else if (log.target_type === "community_post" && log.target_id && log.previous_state) {
        await adminClient
          .from("community_posts")
          .update(log.previous_state as Record<string, unknown>)
          .eq("id", log.target_id);
      }

      await adminClient
        .from("admin_audit_logs")
        .update({ reverted_at: new Date().toISOString() })
        .eq("id", log.id);

      return jsonSuccess({ reverted: true });
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported admin action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
