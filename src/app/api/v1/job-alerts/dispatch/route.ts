import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Scheduled job-alert dispatcher (secured via Authorization: Bearer <CRON_SECRET>).
 * Matches active alerts against recently published vacancies, prevents duplicates
 * using job_alert_delivery_logs UNIQUE(alert_id, vacancy_id), and sends via Resend.
 * Supports both GET (Vercel Cron default) and POST (manual / external schedulers).
 */
async function runDispatch(request: Request) {
  const env = getServerEnv();
  const authHeader = request.headers.get("authorization");

  if (!env.CRON_SECRET || authHeader !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: alerts } = await admin
    .from("job_alerts")
    .select("*")
    .eq("is_active", true);

  let sentCount = 0;
  let skippedCount = 0;

  for (const alert of alerts ?? []) {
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
      .select("email")
      .eq("id", alert.user_id)
      .single();

    if (!profile?.email) continue;

    let q = admin
      .from("job_vacancies")
      .select("id, job_title, company_name, location, salary_min, salary_max, salary_currency, sponsorship_status, deadline")
      .eq("status", "published")
      .ilike("job_title", `%${alert.desired_title}%`)
      .limit(10);

    if (alert.sponsorship_only) {
      q = q.in("sponsorship_status", ["verified_sponsor", "employer_reported"]);
    }
    if (alert.location) {
      q = q.ilike("location", `%${alert.location}%`);
    }

    const { data: matches } = await q;
    if (!matches?.length) continue;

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

      if (env.RESEND_API_KEY) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.ALERT_FROM_EMAIL,
            to: profile.email,
            subject: `New job match: ${v.job_title} at ${v.company_name}`,
            html: `<p><strong>${v.job_title}</strong> — ${v.company_name} (${v.location})</p><p>Sponsorship: ${v.sponsorship_status.replace(/_/g, " ")}</p><p><a href="${env.NEXT_PUBLIC_APP_URL}/jobs">View on UpwardRole</a></p>`,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as { id?: string };
        await admin
          .from("job_alert_delivery_logs")
          .update({
            delivery_status: res.ok ? "sent" : "failed",
            external_message_id: payload.id ?? null,
          })
          .eq("alert_id", alert.id)
          .eq("vacancy_id", v.id);

        if (res.ok) sentCount += 1;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    sentCount,
    skippedCount,
    resendConfigured: Boolean(env.RESEND_API_KEY),
  });
}

export async function GET(request: Request) {
  return runDispatch(request);
}

export async function POST(request: Request) {
  return runDispatch(request);
}
