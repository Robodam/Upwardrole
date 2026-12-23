"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Copy,
  FileText,
  Plus,
  Search,
  Target,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APPLICATION_STATUS_LABELS } from "@/lib/applications/schemas";
import { REGION_LIST } from "@/lib/regional/regions";

interface ApplicationSummary {
  id: string;
  job_title: string;
  company_name: string | null;
  target_region: string;
  status: string;
  last_activity_at: string;
  job_requirements?: Array<{ count: number }>;
  resumes?: Array<{ id: string; version_number: number }>;
}

export function OpportunityHub() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [regionFilter, setRegionFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");

  const queryString = React.useMemo(() => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (regionFilter !== "all") params.set("region", regionFilter);
    if (search.trim()) params.set("q", search.trim());
    return params.toString();
  }, [statusFilter, regionFilter, search]);

  const { data, isLoading } = useQuery<ApplicationSummary[]>({
    queryKey: ["applications", queryString],
    queryFn: async () => {
      const res = await fetch(`/api/v1/applications?${queryString}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load");
      return json.data.applications as ApplicationSummary[];
    },
  });

  const patchStatus = useMutation({
    mutationFn: async (args: { id: string; status: string }) => {
      const res = await fetch(`/api/v1/applications/${args.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: args.status }),
      });
      if (!res.ok) throw new Error("Update failed");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });

  const duplicateApp = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/applications/${id}/duplicate`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Duplicate failed");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });

  const deleteApp = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/applications/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["applications"] }),
  });

  const apps = data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-ur-slate"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role or company..."
            aria-label="Search applications"
            className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface pr-3 pl-9 text-sm focus:border-ur-emerald focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
        >
          <option value="all">All statuses</option>
          {Object.entries(APPLICATION_STATUS_LABELS).map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          aria-label="Filter by target region"
          className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
        >
          <option value="all">All regions</option>
          {REGION_LIST.map((r) => (
            <option key={r.code} value={r.code}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-2xl bg-ur-surface" />
          <div className="h-24 animate-pulse rounded-2xl bg-ur-surface" />
        </div>
      ) : apps.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center">
            <p className="font-display text-base font-semibold text-ur-ink">
              No applications yet
            </p>
            <p className="max-w-md text-sm text-ur-slate">
              Create your first independent application to analyse a job description, match
              evidence, and tailor a region-specific CV.
            </p>
            <Button asChild className="mt-1">
              <Link href="/applications/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create an application
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {apps.map((app) => {
            const reqCount = app.job_requirements?.[0]?.count ?? 0;
            const resumeCount = app.resumes?.length ?? 0;
            return (
              <Card key={app.id}>
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/applications/${app.id}/job-match`}
                        className="font-display text-base font-semibold text-ur-ink hover:text-ur-forest hover:underline"
                      >
                        {app.job_title}
                      </Link>
                      <Badge variant="neutral">{app.target_region}</Badge>
                      <Badge variant="forest">
                        {APPLICATION_STATUS_LABELS[app.status] ?? app.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-ur-slate">
                      {app.company_name || "Company not specified"} · {reqCount} requirements ·{" "}
                      {resumeCount} CV version{resumeCount === 1 ? "" : "s"} · Updated{" "}
                      {new Date(app.last_activity_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Change status for ${app.job_title}`}
                      value={app.status}
                      onChange={(e) =>
                        patchStatus.mutate({ id: app.id, status: e.target.value })
                      }
                      className="h-8 rounded-lg border border-ur-border bg-ur-canvas px-2 text-xs"
                    >
                      {Object.entries(APPLICATION_STATUS_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/applications/${app.id}/job-match`}>
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                        Job Match
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/resume-studio?applicationId=${app.id}`}>
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        CV
                      </Link>
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-ur-slate"
                      aria-label={`Duplicate ${app.job_title}`}
                      onClick={() => duplicateApp.mutate(app.id)}
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-ur-slate"
                      aria-label={`Archive ${app.job_title}`}
                      onClick={() =>
                        patchStatus.mutate({ id: app.id, status: "archived" })
                      }
                    >
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-ur-slate hover:text-ur-rose"
                      aria-label={`Delete ${app.job_title}`}
                      onClick={() => {
                        if (window.confirm(`Permanently delete "${app.job_title}"?`)) {
                          deleteApp.mutate(app.id);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
