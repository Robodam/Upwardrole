import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isDueForFrequency(
  frequency: string,
  lastSentAt: string | null
): boolean {
  if (!lastSentAt) return true;
  if (frequency === "instant") return true;
  const elapsedHours = (Date.now() - new Date(lastSentAt).getTime()) / 3_600_000;
  if (frequency === "weekly") return elapsedHours >= 24 * 6.5;
  return elapsedHours >= 20; // daily
}

/**
 * Scheduled job-alert dispatcher (secured via Authorization: Bearer <CRON_SECRET>).
 * Matches active alerts against recently published vacancies, respects frequency
 * and opt-in preferences, prevents duplicates via job_alert_delivery_logs
 * UNIQUE(alert_id, vacancy_id), and sends branded HTML digests via Resend.
 * Supports both GET (Vercel Cron default) and POST (manual / external schedulers).
 */
async function runDispatch(request: Request) {
  const env = getServerEnv();
  const authHeader = request.headers.get("authorization");

  if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

  const { data: alerts, error: alertsError } = await admin
    .from("job_alerts")
    .select("*")
    .eq("is_active", true);

  if (alertsError) {
    return NextResponse.json({ error: alertsError.message }, { status: 500 });
  }

  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const alert of alerts ?? []) {
    if (!isDueForFrequency(alert.frequency, alert.last_sent_at)) {
      skippedCount += 1;
      continue;
    }

    const { data: prefs } = await admin
      .from("notification_preferences")
      .select("job_alerts_enabled, email_notifications")
      .eq("user_id", alert.user_id)
      .maybeSingle();

    if (!prefs?.job_alerts_enabled || !prefs?.email_notifications) {
      skippedCount += 1;
      continue;
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("email, full_name")
      .eq("id", alert.user_id)
      .single();

    if (!profile?.email) continue;

    const cutoff = new Date(
      Date.now() - Math.max(1, alert.max_age_days ?? 14) * 86_400_000
    ).toISOString();

    let q = admin
      .from("job_vacancies")
      .select(
        "id, job_title, company_name, location, work_mode, salary_min, salary_max, salary_currency, sponsorship_status, deadline"
      )
      .eq("status", "published")
      .gte("published_at", cutoff)
      .ilike("job_title", `%${alert.desired_title.replace(/[%_,]/g, "")}%`)
      .order("published_at", { ascending: false })
      .limit(10);

    if (alert.sponsorship_only) {
      q = q.in("sponsorship_status", ["verified_sponsor", "employer_reported"]);
    }
    if (alert.location) {
      q = q.ilike("location", `%${alert.location.replace(/[%_,]/g, "")}%`);
    }
    if (alert.min_salary && alert.min_salary > 0) {
      q = q.gte("salary_max", alert.min_salary);
    }

    const { data: matches } = await q;
    if (!matches?.length) continue;

    // Reserve unsent rows first to prevent duplicates across concurrent runs
    const newMatches: typeof matches = [];
    for (const v of matches) {
      const { error: dupErr } = await admin.from("job_alert_delivery_logs").insert({
        user_id: alert.user_id,
        alert_id: alert.id,
        vacancy_id: v.id,
        provider: "resend",
        delivery_status: env.RESEND_API_KEY ? "queued" : "skipped",
      });
      if (dupErr) {
        skippedCount += 1;
        continue;
      }
      newMatches.push(v);
    }

    if (newMatches.length === 0 || !env.RESEND_API_KEY) continue;

    const cardsHtml = newMatches
      .map((v) => {
        const isHourlyRate = (v.salary_max ?? v.salary_min ?? 0) > 0 && (v.salary_max ?? v.salary_min ?? 0) <= 250;
        const salary =
          v.salary_min || v.salary_max
            ? `${escapeHtml(v.salary_currency)} ${v.salary_min?.toLocaleString() ?? "?"}–${v.salary_max?.toLocaleString() ?? "?"}${isHourlyRate ? "/hr" : ""}`
            : "Salary not listed";
        const sponsor =
          v.sponsorship_status === "verified_sponsor"
            ? "Verified UK Sponsor"
            : v.sponsorship_status === "employer_reported"
              ? "Employer-reported sponsor (verify independently)"
              : "Sponsorship not verified";
        const deadline = v.deadline ? ` · Closes ${escapeHtml(v.deadline)}` : "";

        return `
          <div style="border:1px solid #e3e9e4;border-radius:12px;padding:14px 16px;margin-bottom:12px;background:#ffffff;">
            <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#17251f;">${escapeHtml(v.job_title)}</p>
            <p style="margin:0 0 6px;font-size:13px;color:#66736d;">${escapeHtml(v.company_name)} · ${escapeHtml(v.location)} (${escapeHtml(v.work_mode)})</p>
            <p style="margin:0 0 8px;font-size:12px;color:#174c3c;">${salary} · ${sponsor}${deadline}</p>
            <a href="${escapeHtml(appUrl)}/jobs" style="font-size:12px;font-weight:600;color:#174c3c;text-decoration:underline;">View &amp; match on UpwardRole</a>
          </div>
        `;
      })
      .join("");

    const subject =
      newMatches.length === 1
        ? `New job match: ${newMatches[0]!.job_title} at ${newMatches[0]!.company_name}`
        : `${newMatches.length} new job matches for "${alert.name}"`;

    const html = `
      <div style="font-family:Inter,system-ui,-apple-system,sans-serif;background:#f7f8f4;padding:28px 16px;color:#17251f;">
        <div style="max-width:560px;margin:0 auto;">
          <p style="margin:0 0 12px;font-size:18px;font-weight:800;color:#174c3c;">upwardrole</p>
          <h1 style="margin:0 0 8px;font-size:20px;color:#17251f;">New matches for your alert</h1>
          <p style="margin:0 0 20px;font-size:13px;color:#66736d;">Hi ${escapeHtml(profile.full_name || "there")}, we found ${newMatches.length} matching opportunit${newMatches.length === 1 ? "y" : "ies"} for <strong>${escapeHtml(alert.name)}</strong>.</p>
          ${cardsHtml}
          <p style="margin:20px 0 0;font-size:11px;color:#66736d;">
            Sponsor badges reflect licence status only and do not guarantee individual visa eligibility.
            Manage or pause alerts anytime in <a href="${escapeHtml(appUrl)}/settings/alerts" style="color:#174c3c;">Settings → Job Alerts</a>.
          </p>
        </div>
      </div>
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.ALERT_FROM_EMAIL,
        to: profile.email,
        subject,
        html,
      }),
    });

    const payload = (await res.json().catch(() => ({}))) as { id?: string; message?: string };

    for (const v of newMatches) {
      await admin
        .from("job_alert_delivery_logs")
        .update({
          delivery_status: res.ok ? "sent" : "failed",
          external_message_id: payload.id ?? null,
          error_message: res.ok ? null : (payload.message ?? `HTTP ${res.status}`),
        })
        .eq("alert_id", alert.id)
        .eq("vacancy_id", v.id);
    }

    if (res.ok) {
      sentCount += 1;
      await admin
        .from("job_alerts")
        .update({ last_sent_at: new Date().toISOString() })
        .eq("id", alert.id);
    } else {
      failedCount += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    sentCount,
    skippedCount,
    failedCount,
    resendConfigured: Boolean(env.RESEND_API_KEY),
  });
}

export async function GET(request: Request) {
  return runDispatch(request);
}

export async function POST(request: Request) {
  return runDispatch(request);
}
