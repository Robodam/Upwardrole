"use client";

import * as React from "react";
import { CheckCircle2, Globe2, Loader2, Save } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { useLanguage } from "@/components/i18n/language-provider";
import { SUPPORTED_LANGUAGES, type AppLanguage } from "@/lib/i18n/translations";
import { REGION_LIST } from "@/lib/regional/regions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const CURRENCIES = ["GBP", "USD", "EUR", "CAD", "AUD", "NGN"] as const;
const TIMEZONES = [
  "Europe/London",
  "UTC",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Africa/Lagos",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "Australia/Sydney",
];

export default function RegionalSettingsPage() {
  const { language, setLanguage } = useLanguage();
  const [defaultTargetRegion, setDefaultTargetRegion] = React.useState("GB");
  const [preferredCurrency, setPreferredCurrency] = React.useState("GBP");
  const [preferredTimezone, setPreferredTimezone] = React.useState("Europe/London");
  const [dateFormat, setDateFormat] = React.useState<"DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD">("DD/MM/YYYY");
  const [timeFormat, setTimeFormat] = React.useState<"24h" | "12h">("24h");
  const [measurementUnit, setMeasurementUnit] = React.useState<"metric" | "imperial">("metric");
  const [locationsText, setLocationsText] = React.useState("");
  const [remotePreference, setRemotePreference] = React.useState<"any" | "remote" | "hybrid" | "onsite">("any");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/v1/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const p = json?.data?.profile;
        if (!p) return;
        if (p.default_target_region) setDefaultTargetRegion(p.default_target_region);
        if (p.preferred_currency) setPreferredCurrency(p.preferred_currency);
        if (p.preferred_timezone) setPreferredTimezone(p.preferred_timezone);
        if (p.date_format) setDateFormat(p.date_format);
        if (p.time_format) setTimeFormat(p.time_format);
        if (p.measurement_unit) setMeasurementUnit(p.measurement_unit);
        if (Array.isArray(p.preferred_job_locations))
          setLocationsText(p.preferred_job_locations.join(", "));
        if (p.remote_preference) setRemotePreference(p.remote_preference);
      })
      .catch(() => null);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const preferredJobLocations = locationsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 15);
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultTargetRegion,
          preferredLanguage: language,
          preferredCurrency,
          preferredTimezone,
          dateFormat,
          timeFormat,
          measurementUnit,
          preferredJobLocations,
          remotePreference,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not save regional preferences.");
      setMsg("Regional preferences saved and applied across your workspace.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Regional Resume Engine"
        title="Regional & language preferences"
        description="Configure your target country, language, currency, timezone, date/time format, and CV conventions. Your selected region stays separate from your browser locale."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe2 className="h-4 w-4 text-ur-emerald-text" />
            Workspace &amp; job-search preferences
          </CardTitle>
          <CardDescription>
            Applied to job recommendations, salary formatting, scheduling, date rendering, and CV defaults.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Country / CV Region</span>
              <select
                value={defaultTargetRegion}
                onChange={(e) => setDefaultTargetRegion(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                {REGION_LIST.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Interface Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Preferred Currency</span>
              <select
                value={preferredCurrency}
                onChange={(e) => setPreferredCurrency(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Time Zone</span>
              <select
                value={preferredTimezone}
                onChange={(e) => setPreferredTimezone(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Date Format</span>
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                <option value="DD/MM/YYYY">DD/MM/YYYY (UK/EU)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (US)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Time Format</span>
              <select
                value={timeFormat}
                onChange={(e) => setTimeFormat(e.target.value as typeof timeFormat)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                <option value="24h">24-hour (14:30)</option>
                <option value="12h">12-hour (2:30 PM)</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Measurement Units</span>
              <select
                value={measurementUnit}
                onChange={(e) => setMeasurementUnit(e.target.value as typeof measurementUnit)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                <option value="metric">Metric (km, cm)</option>
                <option value="imperial">Imperial (mi, in)</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink">
              <span>Work Arrangement Preference</span>
              <select
                value={remotePreference}
                onChange={(e) => setRemotePreference(e.target.value as typeof remotePreference)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                <option value="any">Any (Remote, Hybrid, Onsite)</option>
                <option value="remote">Remote only</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs font-medium text-ur-ink sm:col-span-2 lg:col-span-1">
              <span>Preferred Job Locations</span>
              <input
                value={locationsText}
                onChange={(e) => setLocationsText(e.target.value)}
                placeholder="London, Manchester, Remote"
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save regional preferences
              </Button>
              {msg && (
                <span className="flex items-center gap-1 text-xs text-ur-emerald-text">
                  <CheckCircle2 className="h-4 w-4" /> {msg}
                </span>
              )}
              {err && <span className="text-xs text-[var(--ur-rose-text)]">{err}</span>}
            </div>
          </form>
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-3 font-display text-sm font-semibold text-ur-ink">
          Supported regional CV conventions
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {REGION_LIST.map((region) => (
            <Card
              key={region.code}
              className={region.code === defaultTargetRegion ? "border-ur-emerald/55 ring-1 ring-ur-emerald/25" : ""}
            >
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{region.name}</CardTitle>
                  <Badge variant={region.code === defaultTargetRegion ? "emerald" : "neutral"}>
                    {region.code}
                  </Badge>
                </div>
                <CardDescription>
                  {region.docTerm} · {region.paperSize} · {region.dateFormat}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-ur-slate">
                <p>{region.includePhotoGuidance}</p>
                {region.languageNote && <p className="text-ur-ink">{region.languageNote}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant="forest">{region.spellingLocale}</Badge>
                  <Badge variant="neutral">
                    {region.recommendedPages.entry}–{region.recommendedPages.experienced} pages
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
