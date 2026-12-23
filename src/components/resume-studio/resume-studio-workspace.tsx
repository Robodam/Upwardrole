"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  History,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResumePreview } from "@/components/resume-studio/preview/resume-preview";
import { TrustCheckPanel } from "@/components/resume-studio/trustcheck/trustcheck-panel";
import { runDeterministicAtsCheck } from "@/lib/ats";
import {
  buildResumeAstFromRows,
  extractPlainTextFromAst,
  type ExperienceItem,
  type SkillsGroup,
} from "@/lib/documents/ast";
import { TEMPLATE_REGISTRY } from "@/lib/documents/schema";
import { resolveRegionConfig } from "@/lib/regional/regions";
import { useUiStore } from "@/lib/stores/ui-store";
import type { RegionCode, TemplateId } from "@/types/domain";

interface ResumeRow {
  id: string;
  application_id: string;
  version_number: number;
  title: string;
  template_id: TemplateId;
  target_region: RegionCode;
  region_snapshot: Record<string, unknown> | null;
  style_options: Record<string, unknown> | null;
  is_locked: boolean;
  revision: number;
  last_exported_at: string | null;
}

interface SectionRow {
  id: string;
  section_type: string;
  heading: string;
  content: Record<string, unknown>;
  sort_order: number;
  is_visible: boolean;
}

interface AtsReportRow {
  overall_estimate: number | null;
  formatting_score: number;
  keyword_score: number;
  requirement_score: number | null;
  content_quality_score: number;
  scoring_mode: string;
  recommendations: Array<{ title: string; explanation: string; priority: string }>;
}

interface ResumeBundle {
  resume: ResumeRow;
  sections: SectionRow[];
  latestAtsReport: AtsReportRow | null;
  latestTrustCheckReport: {
    id: string;
    status: string;
    open_high_count: number;
    trustcheck_issues?: Array<{
      id: string;
      issue_type: string;
      severity: "high" | "medium" | "low";
      title: string;
      explanation: string;
      flagged_text: string | null;
      suggested_correction: string | null;
      resolution: "open" | "accepted" | "rejected" | "resolved_manual";
    }>;
  } | null;
  versions: Array<{
    id: string;
    version_number: number;
    title: string;
    is_locked: boolean;
  }>;
  jdKeywords: string[];
  application: {
    id: string;
    job_title: string;
    company_name: string | null;
    target_region: RegionCode;
  } | null;
}

interface ProposalCardState {
  sectionId: string;
  original: string;
  proposed: string;
  explanation: string;
  changedFactsWarning: boolean;
  ungroundedMetrics: string[];
}

export function ResumeStudioWorkspace({ resumeId }: { resumeId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setAssistantContext = useUiStore((s) => s.setAssistantContext);
  const mobileTab = useUiStore((s) => s.resumeMobileTab);
  const setMobileTab = useUiStore((s) => s.setResumeMobileTab);
  const autosaveState = useUiStore((s) => s.autosaveState);
  const setAutosaveState = useUiStore((s) => s.setAutosaveState);

  React.useEffect(() => {
    setAssistantContext("resume_studio");
  }, [setAssistantContext]);

  const { data, isLoading, error } = useQuery<ResumeBundle>({
    queryKey: ["resume", resumeId],
    queryFn: async () => {
      const res = await fetch(`/api/v1/resumes/${resumeId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load resume");
      return json.data as ResumeBundle;
    },
  });

  const [sections, setSections] = React.useState<SectionRow[]>([]);
  const [templateId, setTemplateId] = React.useState<TemplateId>("corporate_ats");
  const [revision, setRevision] = React.useState(1);
  const [conflictMsg, setConflictMsg] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [runningSemantic, setRunningSemantic] = React.useState(false);
  const [aiActionBusy, setAiActionBusy] = React.useState<string | null>(null);
  const [proposal, setProposal] = React.useState<ProposalCardState | null>(null);
  const [semanticReport, setSemanticReport] = React.useState<AtsReportRow | null>(null);

  React.useEffect(() => {
    if (data) {
      setSections(data.sections);
      setTemplateId(data.resume.template_id);
      setRevision(data.resume.revision);
      setSemanticReport(data.latestAtsReport);
      setAutosaveState("idle");
    }
  }, [data, setAutosaveState]);

  const regionConfig = React.useMemo(() => {
    if (!data) return resolveRegionConfig("GB");
    return resolveRegionConfig(
      data.resume.target_region,
      (data.resume.region_snapshot ?? undefined) as Record<string, unknown> | undefined
    );
  }, [data]);

  const ast = React.useMemo(() => {
    if (!data) return null;
    return buildResumeAstFromRows(
      { ...data.resume, template_id: templateId },
      sections,
      regionConfig
    );
  }, [data, sections, templateId, regionConfig]);

  // Live Tier-1 Deterministic ATS Checker (zero AI cost, instant feedback)
  const liveAts = React.useMemo(() => {
    if (!ast) return null;
    const text = extractPlainTextFromAst(ast);
    return runDeterministicAtsCheck({
      resumeText: text,
      sectionTypesPresent: ast.sections.map((s) => s.sectionType),
      hasContactEmail: Boolean(ast.contact.email?.trim()),
      hasPhoneOrLocation: Boolean(ast.contact.phone?.trim() || ast.contact.location?.trim()),
      jdKeywords: data?.jdKeywords ?? [],
      confirmedProfileText: text,
      region: regionConfig,
    });
  }, [ast, data?.jdKeywords, regionConfig]);

  async function persistSection(sec: SectionRow, overrideContent?: Record<string, unknown>) {
    if (!data || data.resume.is_locked) return;
    setConflictMsg(null);
    setAutosaveState("saving");
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}/sections/${sec.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: revision,
          heading: sec.heading,
          isVisible: sec.is_visible,
          content: overrideContent ?? sec.content,
        }),
      });
      const json = await res.json();
      if (res.status === 409) {
        setAutosaveState("error");
        setConflictMsg(json?.error?.message ?? "Conflict detected. Reload latest changes.");
        return;
      }
      if (!res.ok) {
        setAutosaveState("error");
        return;
      }
      setRevision(json.data.revision);
      setAutosaveState("saved", new Date().toISOString());
    } catch {
      setAutosaveState("offline");
    }
  }

  async function persistResumeMeta(patch: Record<string, unknown>) {
    if (!data || data.resume.is_locked) return;
    setAutosaveState("saving");
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedRevision: revision, ...patch }),
      });
      const json = await res.json();
      if (res.status === 409) {
        setAutosaveState("error");
        setConflictMsg(json?.error?.message ?? "Conflict detected.");
        return;
      }
      if (!res.ok) {
        setAutosaveState("error");
        return;
      }
      setRevision(json.data.resume.revision);
      setAutosaveState("saved", new Date().toISOString());
    } catch {
      setAutosaveState("offline");
    }
  }

  function updateLocalSection(secId: string, updater: (prev: SectionRow) => SectionRow) {
    setSections((prev) => prev.map((s) => (s.id === secId ? updater(s) : s)));
    setAutosaveState("dirty");
  }

  async function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    const reordered = next.map((s, idx) => ({ ...s, sort_order: idx }));
    setSections(reordered);
    await persistResumeMeta({ sectionOrder: reordered.map((s) => s.id) });
  }

  async function handleRunAiAction(
    sec: SectionRow,
    action: "concise" | "professional" | "clarity" | "transferable" | "tailor",
    text: string
  ) {
    setActionError(null);
    setAiActionBusy(`${sec.id}-${action}`);
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}/sections/${sec.id}/ai-action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, targetText: text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "AI suggestion failed.");
      setProposal({
        sectionId: sec.id,
        original: json.data.proposal.original,
        proposed: json.data.proposal.proposed,
        explanation: json.data.proposal.explanation,
        changedFactsWarning: Boolean(json.data.proposal.changedFactsWarning),
        ungroundedMetrics: json.data.proposal.ungroundedMetrics ?? [],
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not generate suggestion.");
    } finally {
      setAiActionBusy(null);
    }
  }

  async function acceptProposal() {
    if (!proposal) return;
    const sec = sections.find((s) => s.id === proposal.sectionId);
    if (!sec) return;
    const updatedContent = { ...sec.content, text: proposal.proposed };
    updateLocalSection(sec.id, (prev) => ({ ...prev, content: updatedContent }));
    await persistSection(sec, updatedContent);
    setProposal(null);
  }

  async function handleSnapshotVersion() {
    setActionError(null);
    const res = await fetch(`/api/v1/resumes/${resumeId}/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const json = await res.json();
    if (!res.ok) {
      setActionError(json?.error?.message ?? "Could not save snapshot.");
      return;
    }
    router.push(`/resume-studio?resumeId=${json.data.newDraft.id}`);
    router.refresh();
  }

  async function handleExport(format: "pdf" | "docx") {
    setActionError(null);
    setExporting(true);
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Export failed.");
      const a = document.createElement("a");
      a.href = json.data.signedUrl;
      a.download = json.data.filename;
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
      queryClient.invalidateQueries({ queryKey: ["resume", resumeId] });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  async function handleSemanticAts() {
    setActionError(null);
    setRunningSemantic(true);
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}/ats-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ includeSemantic: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "ATS analysis failed.");
      setSemanticReport(json.data.report);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "ATS analysis failed.");
    } finally {
      setRunningSemantic(false);
    }
  }

  if (isLoading || !ast || !data) {
    return (
      <div className="space-y-4">
        <div className="h-16 animate-pulse rounded-2xl bg-ur-surface" />
        <div className="h-[520px] animate-pulse rounded-2xl bg-ur-surface" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 p-6 text-sm text-[var(--ur-rose-text)]">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error instanceof Error ? error.message : "Resume unavailable."}</span>
        </CardContent>
      </Card>
    );
  }

  const isLocked = data.resume.is_locked;
  const availableTemplates = TEMPLATE_REGISTRY;

  return (
    <div className="space-y-4">
      {/* Persistent top toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-ur-border bg-ur-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-display text-lg font-bold text-ur-ink">
              {data.resume.title}
            </h1>
            <Badge variant="neutral">{regionConfig.code} · {regionConfig.paperSize}</Badge>
            {isLocked && (
              <Badge variant="amber">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Locked snapshot
              </Badge>
            )}
            <Badge
              variant={
                autosaveState === "error" || autosaveState === "offline"
                  ? "rose"
                  : autosaveState === "saving"
                    ? "amber"
                    : "emerald"
              }
              aria-live="polite"
            >
              {autosaveState === "saving" && "Saving..."}
              {autosaveState === "saved" && "Saved"}
              {autosaveState === "dirty" && "Unsaved edits"}
              {autosaveState === "offline" && "Offline / retry"}
              {autosaveState === "error" && "Save error"}
              {autosaveState === "idle" && `Rev ${revision}`}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select template"
            value={templateId}
            disabled={isLocked}
            onChange={(e) => {
              const nextTpl = e.target.value as TemplateId;
              setTemplateId(nextTpl);
              persistResumeMeta({ templateId: nextTpl });
            }}
            className="h-9 rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs font-medium"
          >
            {availableTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          {data.versions.length > 1 && (
            <select
              aria-label="Switch resume version"
              value={resumeId}
              onChange={(e) => router.push(`/resume-studio?resumeId=${e.target.value}`)}
              className="h-9 rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs"
            >
              {data.versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version_number} {v.is_locked ? "(Locked)" : "(Draft)"}
                </option>
              ))}
            </select>
          )}

          <Button size="sm" variant="outline" onClick={handleSnapshotVersion}>
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Save version
          </Button>
          <Button size="sm" variant="outline" onClick={() => handleExport("docx")} disabled={exporting}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            DOCX
          </Button>
          <Button size="sm" onClick={() => handleExport("pdf")} disabled={exporting}>
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Export PDF
          </Button>
        </div>
      </div>

      {conflictMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
        >
          <span>{conflictMsg}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => queryClient.invalidateQueries({ queryKey: ["resume", resumeId] })}
          >
            Reload latest
          </Button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Non-destructive AI proposal banner */}
      {proposal && (
        <Card className="border-ur-emerald/40 bg-[var(--ur-emerald-bg)]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Suggested revision (review before applying)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p className="text-ur-slate">{proposal.explanation}</p>
            {proposal.changedFactsWarning && (
              <p className="flex items-center gap-1.5 rounded bg-ur-amber-bg px-2.5 py-1.5 text-[var(--ur-amber-text)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Please verify accuracy
                  {proposal.ungroundedMetrics.length > 0
                    ? ` — flagged new numbers: ${proposal.ungroundedMetrics.join(", ")}`
                    : ""}
                  .
                </span>
              </p>
            )}
            <div className="rounded-lg border border-ur-border bg-ur-surface p-3 text-ur-ink whitespace-pre-line">
              {proposal.proposed}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={acceptProposal}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Accept &amp; replace
              </Button>
              <Button size="sm" variant="outline" onClick={() => setProposal(null)}>
                Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Mobile Edit / Preview / Checks segmented toggle */}
      <div className="flex rounded-xl border border-ur-border bg-ur-surface p-1 xl:hidden">
        {(["edit", "preview", "checks"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-medium capitalize transition-colors ${
              mobileTab === tab
                ? "bg-ur-forest text-white"
                : "text-ur-slate hover:text-ur-ink"
            }`}
          >
            {tab === "checks" ? "ATS Check" : tab}
          </button>
        ))}
      </div>

      {/* Main split workspace */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Editor column */}
        <div
          className={`space-y-4 xl:col-span-6 ${
            mobileTab !== "edit" ? "hidden xl:block" : ""
          }`}
        >
          {sections.map((sec, idx) => (
            <Card key={sec.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm">{sec.heading}</CardTitle>
                  <div className="flex items-center gap-1">
                    {sec.section_type !== "contact" && !isLocked && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Move section up"
                          disabled={idx <= 1}
                          onClick={() => moveSection(idx, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Move section down"
                          disabled={idx === sections.length - 1}
                          onClick={() => moveSection(idx, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label={sec.is_visible ? "Hide section" : "Show section"}
                          onClick={() => {
                            const updated = { ...sec, is_visible: !sec.is_visible };
                            updateLocalSection(sec.id, () => updated);
                            persistSection(updated);
                          }}
                        >
                          {sec.is_visible ? (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {sec.section_type === "contact" && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(["fullName", "headline", "email", "phone", "location"] as const).map(
                      (field) => (
                        <input
                          key={field}
                          type="text"
                          disabled={isLocked}
                          value={String(sec.content[field] ?? "")}
                          placeholder={field}
                          aria-label={`Contact ${field}`}
                          onChange={(e) =>
                            updateLocalSection(sec.id, (prev) => ({
                              ...prev,
                              content: { ...prev.content, [field]: e.target.value },
                            }))
                          }
                          onBlur={() => persistSection(sec)}
                          className="h-9 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-xs focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
                        />
                      )
                    )}
                  </div>
                )}

                {sec.section_type === "summary" && (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      disabled={isLocked}
                      value={String(sec.content.text ?? "")}
                      onChange={(e) =>
                        updateLocalSection(sec.id, (prev) => ({
                          ...prev,
                          content: { ...prev.content, text: e.target.value },
                        }))
                      }
                      onBlur={() => persistSection(sec)}
                      placeholder="Write a concise, factual summary..."
                      className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-xs focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
                    />
                    {!isLocked && (
                      <div className="flex flex-wrap gap-1.5">
                        {(["concise", "professional", "clarity", "tailor"] as const).map(
                          (action) => (
                            <Button
                              key={action}
                              size="sm"
                              variant="outline"
                              disabled={
                                aiActionBusy !== null ||
                                String(sec.content.text ?? "").trim().length < 10
                              }
                              onClick={() =>
                                handleRunAiAction(sec, action, String(sec.content.text ?? ""))
                              }
                              className="h-7 px-2.5 text-[11px] capitalize"
                            >
                              {aiActionBusy === `${sec.id}-${action}` ? (
                                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                              ) : (
                                <Sparkles className="h-3 w-3" aria-hidden="true" />
                              )}
                              {action === "tailor" ? "Tailor to role" : action}
                            </Button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}

                {sec.section_type === "experience" && (
                  <div className="space-y-3">
                    {((sec.content.items ?? []) as ExperienceItem[]).map((item, ei) => (
                      <div
                        key={ei}
                        className="space-y-2 rounded-xl border border-ur-border bg-ur-canvas p-3"
                      >
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            disabled={isLocked}
                            value={item.title}
                            aria-label="Job title"
                            onChange={(e) => {
                              const items = [...((sec.content.items ?? []) as ExperienceItem[])];
                              items[ei] = { ...item, title: e.target.value };
                              updateLocalSection(sec.id, (prev) => ({
                                ...prev,
                                content: { ...prev.content, items },
                              }));
                            }}
                            onBlur={() => persistSection(sec)}
                            className="h-8 rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs font-medium"
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            value={item.employer}
                            aria-label="Employer"
                            onChange={(e) => {
                              const items = [...((sec.content.items ?? []) as ExperienceItem[])];
                              items[ei] = { ...item, employer: e.target.value };
                              updateLocalSection(sec.id, (prev) => ({
                                ...prev,
                                content: { ...prev.content, items },
                              }));
                            }}
                            onBlur={() => persistSection(sec)}
                            className="h-8 rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
                          />
                        </div>
                        <textarea
                          rows={3}
                          disabled={isLocked}
                          value={(item.bullets ?? []).join("\n")}
                          aria-label="Role bullet points"
                          onChange={(e) => {
                            const items = [...((sec.content.items ?? []) as ExperienceItem[])];
                            items[ei] = {
                              ...item,
                              bullets: e.target.value.split("\n"),
                            };
                            updateLocalSection(sec.id, (prev) => ({
                              ...prev,
                              content: { ...prev.content, items },
                            }));
                          }}
                          onBlur={() => persistSection(sec)}
                          placeholder="One bullet per line"
                          className="w-full rounded-lg border border-ur-border bg-ur-surface p-2 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {sec.section_type === "skills" && (
                  <div className="space-y-2">
                    {((sec.content.groups ?? []) as SkillsGroup[]).map((group, gi) => (
                      <div key={gi} className="space-y-1">
                        <p className="text-[11px] font-medium text-ur-slate">{group.label}</p>
                        <input
                          type="text"
                          disabled={isLocked}
                          value={(group.items ?? []).join(", ")}
                          onChange={(e) => {
                            const groups = [...((sec.content.groups ?? []) as SkillsGroup[])];
                            groups[gi] = {
                              ...group,
                              items: e.target.value.split(",").map((s) => s.trim()),
                            };
                            updateLocalSection(sec.id, (prev) => ({
                              ...prev,
                              content: { ...prev.content, groups },
                            }));
                          }}
                          onBlur={() => persistSection(sec)}
                          className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {!["contact", "summary", "experience", "skills"].includes(sec.section_type) && (
                  <p className="text-xs text-ur-slate">
                    Synced from your Career Profile. Updates render live in the preview and PDF.
                  </p>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Live ATS Panel (desktop inside editor column below sections; mobile tab) */}
          <div className={mobileTab === "checks" ? "block" : "hidden xl:block"}>
            {liveAts && (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-sm">Live ATS Compatibility Estimate</CardTitle>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleSemanticAts}
                      disabled={runningSemantic}
                    >
                      {runningSemantic ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Run deep check
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-ur-border bg-ur-canvas p-3">
                      <p className="text-ur-slate">Formatting</p>
                      <p className="mt-1 font-display text-xl font-bold text-ur-ink">
                        {liveAts.formattingScore}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-ur-border bg-ur-canvas p-3">
                      <p className="text-ur-slate">Keyword coverage</p>
                      <p className="mt-1 font-display text-xl font-bold text-ur-ink">
                        {liveAts.keywordScore}%
                      </p>
                    </div>
                    <div className="rounded-xl border border-ur-border bg-ur-canvas p-3">
                      <p className="text-ur-slate">Requirement fit</p>
                      <p className="mt-1 font-display text-xl font-bold text-ur-ink">
                        {semanticReport?.requirement_score != null
                          ? `${semanticReport.requirement_score}%`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {liveAts.formattingFindings.length > 0 && (
                    <div className="space-y-1">
                      <p className="font-semibold text-ur-ink">Formatting checks</p>
                      {liveAts.formattingFindings.map((f) => (
                        <p key={f} className="flex items-center gap-1.5 text-[var(--ur-amber-text)]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {f}
                        </p>
                      ))}
                    </div>
                  )}

                  {liveAts.spellingHints.length > 0 && (
                    <div className="space-y-1">
                      <p className="font-semibold text-ur-ink">
                        Regional spelling ({regionConfig.spellingLocale})
                      </p>
                      {liveAts.spellingHints.map((s) => (
                        <p key={s.found} className="text-ur-slate">
                          Consider <strong>{s.prefer}</strong> instead of {s.found}.
                        </p>
                      ))}
                    </div>
                  )}

                  {liveAts.missingKeywords.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-semibold text-ur-ink">Missing keywords</p>
                      <div className="flex flex-wrap gap-1.5">
                        {liveAts.missingKeywords.slice(0, 12).map((mk) => (
                          <Badge
                            key={mk.keyword}
                            variant={mk.status === "supported_in_profile" ? "emerald" : "neutral"}
                          >
                            {mk.keyword}
                            {mk.status === "supported_in_profile" ? " (in profile)" : " (gap)"}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {semanticReport?.recommendations && semanticReport.recommendations.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-semibold text-ur-ink">Recommendations</p>
                      {semanticReport.recommendations.slice(0, 5).map((r, i) => (
                        <p key={i} className="flex items-start gap-1.5 text-ur-ink">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ur-emerald"
                            aria-hidden="true"
                          />
                          <span>
                            <strong>{r.title}:</strong> {r.explanation}
                          </span>
                        </p>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-ur-slate">{liveAts.disclaimer}</p>
                </CardContent>
              </Card>
            )}
            <div className="mt-4">
              <TrustCheckPanel
                resumeId={resumeId}
                initialReport={data.latestTrustCheckReport ?? null}
              />
            </div>
          </div>
        </div>

        {/* Live Preview column */}
        <div
          className={`xl:col-span-6 ${
            mobileTab !== "preview" ? "hidden xl:block" : ""
          }`}
        >
          <div className="xl:sticky xl:top-6">
            <ResumePreview ast={ast} />
          </div>
        </div>
      </div>
    </div>
  );
}
