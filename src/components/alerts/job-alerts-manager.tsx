"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AlertRow {
  id: string;
  name: string;
  desired_title: string;
  location: string | null;
  frequency: "instant" | "daily" | "weekly";
  sponsorship_only: boolean;
  is_active: boolean;
}

export function JobAlertsManager() {
  const queryClient = useQueryClient();
  const [name, setName] = React.useState("");
  const [desiredTitle, setDesiredTitle] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [minSalary, setMinSalary] = React.useState("");
  const [frequency, setFrequency] = React.useState<"instant" | "daily" | "weekly">("daily");
  const [sponsorshipOnly, setSponsorshipOnly] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const { data } = useQuery<{
    alerts: AlertRow[];
    preferences: { job_alerts_enabled: boolean };
  }>({
    queryKey: ["job-alerts"],
    queryFn: async () => {
      const res = await fetch("/api/v1/job-alerts");
      const json = await res.json();
      return json.data;
    },
  });

  const toggleMaster = useMutation({
    mutationFn: async (enabled: boolean) => {
      await fetch("/api/v1/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobAlertsEnabled: enabled }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["job-alerts"] }),
  });

  const createAlert = useMutation({
    mutationFn: async () => {
      setFormError(null);
      const res = await fetch("/api/v1/job-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || `${desiredTitle.trim()} Alert`,
          desiredTitle: desiredTitle.trim(),
          location: location.trim() || null,
          minSalary: minSalary.trim() !== "" ? Number(minSalary) : null,
          frequency,
          sponsorshipOnly,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not create alert.");
      }
    },
    onSuccess: () => {
      setName("");
      setDesiredTitle("");
      setLocation("");
      setMinSalary("");
      queryClient.invalidateQueries({ queryKey: ["job-alerts"] });
    },
    onError: (err: unknown) => {
      setFormError(err instanceof Error ? err.message : "Could not create alert.");
    },
  });

  const deleteAlert = useMutation({
    mutationFn: async (id: string) => {
      await fetch(`/api/v1/job-alerts/${id}`, { method: "DELETE" });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["job-alerts"] }),
  });

  const alerts = data?.alerts ?? [];
  const enabled = Boolean(data?.preferences?.job_alerts_enabled);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-semibold text-ur-ink">Enable Job Alerts</p>
              <p className="text-xs text-ur-slate">
                Receive matching marketplace vacancies by email via Resend when configured.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ur-ink">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => toggleMaster.mutate(e.target.checked)}
              className="h-4 w-4 accent-ur-forest"
            />
            {enabled ? "On" : "Off"}
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create an alert profile</CardTitle>
          <CardDescription>
            Example: “SOC Analyst – Manchester” or “IT Support Engineer – UK (Sponsored)”.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!desiredTitle.trim()) return;
              createAlert.mutate();
            }}
            className="grid gap-3 sm:grid-cols-2"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alert label (optional)"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
            />
            <input
              type="text"
              required
              value={desiredTitle}
              onChange={(e) => setDesiredTitle(e.target.value)}
              placeholder="Desired job title"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Preferred location (optional)"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              value={minSalary}
              onChange={(e) => setMinSalary(e.target.value)}
              placeholder="Min salary / hourly rate (optional, e.g. 11.50 or 35000)"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
            />
            <select
              value={frequency}
              onChange={(e) =>
                setFrequency(e.target.value as "instant" | "daily" | "weekly")
              }
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm sm:col-span-2"
            >
              <option value="instant">Instant alerts</option>
              <option value="daily">Daily digest</option>
              <option value="weekly">Weekly digest</option>
            </select>
            {formError && (
              <p
                role="alert"
                className="rounded-xl bg-ur-rose-bg p-2.5 text-xs text-[var(--ur-rose-text)] sm:col-span-2"
              >
                {formError}
              </p>
            )}
            <label className="flex items-center gap-2 text-sm text-ur-ink sm:col-span-2">
              <input
                type="checkbox"
                checked={sponsorshipOnly}
                onChange={(e) => setSponsorshipOnly(e.target.checked)}
                className="h-4 w-4 accent-ur-forest"
              />
              Only include employers with verified or reported sponsor status
            </label>
            <div>
              <Button type="submit" disabled={createAlert.isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Save job alert
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {alerts.map((alert) => (
          <Card key={alert.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium text-ur-ink">{alert.name}</p>
                <p className="text-xs text-ur-slate">
                  {alert.desired_title}
                  {alert.location ? ` · ${alert.location}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="neutral">{alert.frequency}</Badge>
                {alert.sponsorship_only && <Badge variant="emerald">Sponsorship</Badge>}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-ur-slate hover:text-ur-rose"
                  aria-label="Delete alert"
                  onClick={() => deleteAlert.mutate(alert.id)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
