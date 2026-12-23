"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MinusCircle,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { REGION_CONFIGS, REGION_LIST } from "@/lib/regional/regions";
import { useUiStore } from "@/lib/stores/ui-store";
import type { MatchClassification, RegionCode, SourceRef } from "@/types/domain";

interface RequirementRow {
  id: string;
  title: string;
  description: string | null;
  priority: "essential" | "desirable";
  category: string;
  keywords: string[];
  is_user_edited: boolean;
}

interface EvidenceMatchRow {
  id: string;
  requirement_id: string;
  classification: MatchClassification;
  rationale: string;
  source_refs: SourceRef[];
  follow_up_question: string | null;
  user_note: string | null;
  review_status: "confirmed" | "pending_review" | "rejected";
}

interface AppBundle {
  application: {
    id: string;
    job_title: string;
    company_name: string | null;
    job_description: string;
    target_region: RegionCode;
    status: string;
  };
  requirements: RequirementRow[];
  evidenceMatches: EvidenceMatchRow[];
}

function MatchBadge({ classification }: { classification: MatchClassification }) {
  switch (classification) {
    case "demonstrated":
      return (
        <Badge variant="emerald">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Demonstrated
        </Badge>
      );
    case "transferable":
      return (
        <Badge variant="forest">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          Transferable
        </Badge>
      );
    case "additional_evidence_needed":
      return (
        <Badge variant="amber">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Needs evidence
        </Badge>
      );
    case "no_evidence_found":
      return (
        <Badge variant="neutral">
          <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Not found
        </Badge>
      );
  }
}

export function JobMatchWorkspace({ applicationId }: { applicationId: string }) {
  const queryClient = useQueryClient();
  const setAssistantContext = useUiStore((s) => s.setAssistantContext);

  React.useEffect(() => {
    setAssistantContext("job_match");
  }, [setAssistantContext]);

  const { data, isLoading, error } = useQuery<AppBundle>({
    queryKey: ["application", applicationId],
    queryFn: async () => {
      const res = await fetch(`/api/v1/applications/${applicationId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load application");
      return json.data as AppBundle;
    },
  });

  const [jd, setJd] = React.useState("");
  const [region, setRegion] = React.useState<RegionCode>("GB");
  const [newReqTitle, setNewReqTitle] = React.useState("");
  const [newReqPriority, setNewReqPriority] = React.useState<"essential" | "desirable">(
    "essential"
  );
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (data?.application) {
      setJd(data.application.job_description ?? "");
      setRegion(data.application.target_region);
    }
  }, [data?.application]);

  const saveApp = useMutation({
    mutationFn: async (patch: Record<string, unknown>) => {
      const res = await fetch(`/api/v1/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Save failed");
      return json.data;
    },
    onSuccess: () => {
      setActionNotice("Saved application settings.");
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] });
      setTimeout(() => setActionNotice(null), 2500);
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : "Save failed"),
  });

  const analyzeJob = useMutation({
    mutationFn: async () => {
      setActionError(null);
      setActionNotice(null);
      // Save latest JD first before AI analysis
      await fetch(`/api/v1/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription: jd, targetRegion: region }),
      });

      const res = await fetch(`/api/v1/applications/${applicationId}/analyze-job`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ replaceExisting: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Analysis failed");
      return json.data;
    },
    onSuccess: (res) => {
      setActionNotice(`Extracted ${res.requirements.length} editable requirements.`);
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : "Job analysis failed"),
  });

  const matchEvidence = useMutation({
    mutationFn: async () => {
      setActionError(null);
      setActionNotice(null);
      const res = await fetch(`/api/v1/applications/${applicationId}/match-evidence`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Evidence matching failed");
      return json.data;
    },
    onSuccess: (res) => {
      const strippedNote =
        res.strippedInvalidRefs > 0
          ? ` (${res.strippedInvalidRefs} unverified reference(s) stripped automatically.)`
          : "";
      setActionNotice(
        `Matched ${res.matches.length} requirements against ${res.confirmedEvidenceCount} confirmed profile item(s).${strippedNote}`
      );
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : "Evidence matching failed"),
  });

  const addReq = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/v1/applications/${applicationId}/requirements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newReqTitle.trim(),
          priority: newReqPriority,
          category: "technical_skill",
        }),
      });
      if (!res.ok) throw new Error("Could not add requirement");
    },
    onSuccess: () => {
      setNewReqTitle("");
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] });
    },
  });

  const deleteReq = useMutation({
    mutationFn: async (reqId: string) => {
      const res = await fetch(
        `/api/v1/applications/${applicationId}/requirements/${reqId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Could not delete requirement");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] }),
  });

  const patchMatch = useMutation({
    mutationFn: async (args: { matchId: string; patch: Record<string, unknown> }) => {
      const res = await fetch(
        `/api/v1/applications/${applicationId}/evidence-matches/${args.matchId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(args.patch),
        }
      );
      if (!res.ok) throw new Error("Could not update match");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] }),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-ur-surface" />
        <div className="h-64 animate-pulse rounded-2xl bg-ur-surface" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 p-6 text-sm text-[var(--ur-rose-text)]">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error instanceof Error ? error.message : "Application not found."}</span>
        </CardContent>
      </Card>
    );
  }

  const matchByReqId = new Map(data.evidenceMatches.map((m) => [m.requirement_id, m]));
  const essential = data.requirements.filter((r) => r.priority === "essential");
  const desirable = data.requirements.filter((r) => r.priority === "desirable");
  const regionConfig = REGION_CONFIGS[region];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="forest">Job Match · {data.application.target_region}</Badge>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-ur-ink sm:text-3xl">
            {data.application.job_title}
          </h1>
          <p className="text-sm text-ur-slate">
            {data.application.company_name || "Company not specified"} · Target document:{" "}
            {regionConfig.docTerm} ({regionConfig.paperSize}, {regionConfig.spellingLocale})
          </p>
        </div>
        <Button asChild>
          <Link href={`/resume-studio?applicationId=${applicationId}`}>
            Open Resume Studio
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3.5 text-sm text-[var(--ur-rose-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}
      {actionNotice && (
        <div className="flex items-start gap-2 rounded-xl border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3.5 text-sm text-ur-emerald-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Job description & regional override */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Job description &amp; target region</CardTitle>
          <CardDescription>
            Changing region here applies only to this application and does not alter your Career
            Profile.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Target region"
              value={region}
              onChange={(e) => setRegion(e.target.value as RegionCode)}
              className="h-9 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
            >
              {REGION_LIST.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name} ({r.docTerm} · {r.paperSize})
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              disabled={saveApp.isPending}
              onClick={() => saveApp.mutate({ jobDescription: jd, targetRegion: region })}
            >
              Save changes
            </Button>
          </div>
          <textarea
            rows={6}
            value={jd}
            onChange={(e) => setJd(e.target.value)}
            placeholder="Paste the job description here..."
            aria-label="Job description"
            className="w-full rounded-[10px] border border-ur-border bg-ur-surface p-3 text-sm focus:border-ur-emerald focus:outline-none"
          />
          <div className="flex flex-wrap gap-2.5">
            <Button
              onClick={() => analyzeJob.mutate()}
              disabled={analyzeJob.isPending || jd.trim().length < 40}
            >
              {analyzeJob.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              Analyse job
            </Button>
            <Button
              variant="emerald"
              onClick={() => matchEvidence.mutate()}
              disabled={matchEvidence.isPending || data.requirements.length === 0}
            >
              {matchEvidence.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              Match my experience
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Extracted Requirements & Evidence Matches */}
      {[
        { label: "Essential requirements", items: essential },
        { label: "Desirable requirements", items: desirable },
      ].map((group) => (
        <Card key={group.label}>
          <CardHeader>
            <CardTitle className="text-base">
              {group.label} ({group.items.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {group.items.length === 0 ? (
              <p className="text-sm text-ur-slate">
                None extracted yet. Click <strong>Analyse job</strong> or add one below.
              </p>
            ) : (
              group.items.map((req) => {
                const match = matchByReqId.get(req.id);
                return (
                  <div
                    key={req.id}
                    className="space-y-2.5 rounded-xl border border-ur-border bg-ur-canvas p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-ur-ink">{req.title}</p>
                          <Badge variant="neutral">{req.category.replace(/_/g, " ")}</Badge>
                          {match && <MatchBadge classification={match.classification} />}
                        </div>
                        {req.description && (
                          <p className="mt-1 text-xs text-ur-slate">{req.description}</p>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-ur-slate hover:text-ur-rose"
                        aria-label={`Delete requirement ${req.title}`}
                        onClick={() => deleteReq.mutate(req.id)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>

                    {match && (
                      <div className="space-y-2 rounded-lg border border-ur-border bg-ur-surface p-3 text-xs">
                        <p className="text-ur-ink">{match.rationale}</p>
                        {match.source_refs && match.source_refs.length > 0 && (
                          <div className="space-y-1">
                            <p className="font-semibold text-ur-slate">Supporting evidence:</p>
                            {match.source_refs.map((ref, idx) => (
                              <p
                                key={`${ref.entityId}-${idx}`}
                                className="rounded bg-ur-canvas px-2 py-1 text-ur-ink"
                              >
                                <span className="font-medium uppercase text-[10px] text-ur-forest">
                                  {ref.entityType}:
                                </span>{" "}
                                {ref.snippet || ref.entityId}
                              </p>
                            ))}
                          </div>
                        )}
                        {match.follow_up_question && (
                          <p className="flex items-start gap-1.5 rounded bg-ur-amber-bg px-2.5 py-1.5 text-[var(--ur-amber-text)]">
                            <HelpCircle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{match.follow_up_question}</span>
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Badge
                            variant={match.review_status === "confirmed" ? "emerald" : "amber"}
                          >
                            {match.review_status === "confirmed"
                              ? "Confirmed by you"
                              : match.review_status === "rejected"
                                ? "Rejected"
                                : "Pending confirmation"}
                          </Badge>
                          {match.review_status !== "confirmed" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                patchMatch.mutate({
                                  matchId: match.id,
                                  patch: { reviewStatus: "confirmed" },
                                })
                              }
                            >
                              Confirm match
                            </Button>
                          )}
                          {match.review_status !== "rejected" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                patchMatch.mutate({
                                  matchId: match.id,
                                  patch: { reviewStatus: "rejected" },
                                })
                              }
                            >
                              Reject
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      ))}

      {/* Manual add requirement */}
      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newReqTitle.trim().length < 2) return;
              addReq.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newReqTitle}
              onChange={(e) => setNewReqTitle(e.target.value)}
              placeholder="Add a requirement manually..."
              className="h-9 flex-1 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
            />
            <select
              value={newReqPriority}
              onChange={(e) =>
                setNewReqPriority(e.target.value as "essential" | "desirable")
              }
              className="h-9 rounded-[10px] border border-ur-border bg-ur-surface px-2.5 text-sm"
            >
              <option value="essential">Essential</option>
              <option value="desirable">Desirable</option>
            </select>
            <Button type="submit" size="sm" variant="secondary" disabled={addReq.isPending}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add requirement
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
