import { z } from "zod";
import { requireAdmin, writeAdminAuditLog } from "@/lib/admin/require-admin";
import {
  analyzeFeedbackRecords,
  buildFeedbackCsv,
  type FeedbackExportRow,
} from "@/lib/feedback/export";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

function computePeriodRange(period: string, start?: string | null, end?: string | null) {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();

  if (period === "custom" && start && end) {
    return { from: `${start}T00:00:00.000Z`, to: `${end}T23:59:59.999Z`, label: `${start} to ${end}` };
  }
  if (period === "this_week") {
    const day = (now.getUTCDay() + 6) % 7;
    const fromDate = new Date(Date.UTC(y, m, now.getUTCDate() - day));
    return { from: fromDate.toISOString(), to: now.toISOString(), label: "Current week" };
  }
  if (period === "last_week") {
    const day = (now.getUTCDay() + 6) % 7;
    const fromDate = new Date(Date.UTC(y, m, now.getUTCDate() - day - 7));
    const toDate = new Date(Date.UTC(y, m, now.getUTCDate() - day - 1, 23, 59, 59));
    return { from: fromDate.toISOString(), to: toDate.toISOString(), label: "Previous week" };
  }
  if (period === "this_month") {
    const fromDate = new Date(Date.UTC(y, m, 1));
    return { from: fromDate.toISOString(), to: now.toISOString(), label: "Current month" };
  }
  if (period === "last_month") {
    const fromDate = new Date(Date.UTC(y, m - 1, 1));
    const toDate = new Date(Date.UTC(y, m, 0, 23, 59, 59));
    return { from: fromDate.toISOString(), to: toDate.toISOString(), label: "Previous month" };
  }
  return { from: null, to: null, label: "All time" };
}

export async function GET(request: Request) {
  try {
    const { user, adminClient } = await requireAdmin("view_feedback");
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") ?? "all";
    const feature = searchParams.get("feature") ?? "";
    const minRating = searchParams.get("rating") ? Number(searchParams.get("rating")) : null;
    const status = searchParams.get("status") ?? "";
    const exportFmt = searchParams.get("export"); // "csv" | "xlsx"
    const start = searchParams.get("start");
    const end = searchParams.get("end");

    const range = computePeriodRange(period, start, end);

    let q = adminClient
      .from("feedback_submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (range.from) q = q.gte("created_at", range.from);
    if (range.to) q = q.lte("created_at", range.to);
    if (feature) q = q.eq("feature_area", feature);
    if (minRating && minRating >= 1 && minRating <= 5) q = q.eq("rating", minRating);
    if (status) q = q.eq("status", status);

    const { data: rows, error } = await q;
    if (error && error.code !== "42703") {
      throw new AppError("INTERNAL_ERROR", error.message, 500);
    }

    const submissions = (rows ?? []) as FeedbackExportRow[];

    if (exportFmt === "csv" || exportFmt === "xlsx") {
      await requireAdmin("export_feedback");
      const generatedAt = new Date().toISOString();
      const csv = buildFeedbackCsv(submissions, {
        periodLabel: range.label,
        generatedAt,
      });

      try {
        await adminClient.from("feedback_exports").insert({
          requested_by_user_id: user.id,
          format: exportFmt,
          period_label: range.label,
          filters: { feature, minRating, status, period },
          row_count: submissions.length,
        });
      } catch {
        // Ignore before migration 0009
      }

      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "feedback_exported",
        targetType: "feedback_submissions",
        reason: `Exported ${submissions.length} row(s) (${range.label})`,
        newState: { format: exportFmt, count: submissions.length },
        reversible: false,
      });

      const ext = exportFmt === "xlsx" ? "csv" : "csv";
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="upwardrole-feedback-${period}.${ext}"`,
        },
      });
    }

    const analysis = analyzeFeedbackRecords(submissions);

    const { data: reports } = await adminClient
      .from("feedback_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(12);

    return jsonSuccess({
      submissions,
      analysis,
      periodLabel: range.label,
      reports: reports ?? [],
    });
  } catch (err) {
    return jsonError(err);
  }
}

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark_status"),
    id: z.string().uuid(),
    status: z.enum(["new", "reviewed", "actioned"]),
    adminNote: z.string().max(500).optional(),
  }),
  z.object({
    action: z.literal("generate_report"),
    periodType: z.enum(["weekly", "monthly", "custom"]).default("weekly"),
    period: z.string().default("this_week"),
    start: z.string().optional(),
    end: z.string().optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const { user, adminClient } = await requireAdmin("view_feedback");
    const raw = await request.json();
    const parsed = postSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid feedback management request.", 400);
    }

    const d = parsed.data;
    if (d.action === "mark_status") {
      await adminClient
        .from("feedback_submissions")
        .update({
          status: d.status,
          admin_note: d.adminNote?.trim() || null,
          reviewed_by_user_id: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", d.id);
      return jsonSuccess({ updated: true });
    }

    if (d.action === "generate_report") {
      const range = computePeriodRange(d.period, d.start, d.end);
      let q = adminClient.from("feedback_submissions").select("*").limit(500);
      if (range.from) q = q.gte("created_at", range.from);
      if (range.to) q = q.lte("created_at", range.to);
      const { data: rows } = await q;
      const submissions = (rows ?? []) as FeedbackExportRow[];
      const analysis = analyzeFeedbackRecords(submissions);

      const startDay = (range.from ?? new Date().toISOString()).slice(0, 10);
      const endDay = (range.to ?? new Date().toISOString()).slice(0, 10);

      const { data: report } = await adminClient
        .from("feedback_reports")
        .insert({
          period_type: d.periodType,
          period_start: startDay,
          period_end: endDay,
          metrics: {
            sampleSize: analysis.sampleSize,
            averageRating: analysis.averageRating,
            medianRating: analysis.medianRating,
            distribution: analysis.distribution,
          },
          summary: analysis.summary,
          themes: analysis.themes,
          recommendations: analysis.recommendations,
          sample_size: analysis.sampleSize,
          generation_status: analysis.insufficientData ? "insufficient_data" : "completed",
          created_by_user_id: user.id,
        })
        .select("*")
        .single();

      await writeAdminAuditLog({
        actorUserId: user.id,
        actionType: "feedback_report_generated",
        targetType: "feedback_report",
        targetId: report?.id ?? null,
        newState: { periodType: d.periodType, sampleSize: analysis.sampleSize },
        reversible: false,
      });

      return jsonSuccess({ report, analysis }, 201);
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
