"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Loader2,
  Sparkles,
  X,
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
import { ResumePreview } from "@/components/resume-studio/preview/resume-preview";
import { TEMPLATE_REGISTRY, type TemplateMetadata } from "@/lib/documents/schema";
import { buildSampleAstForTemplate } from "@/lib/documents/sample-ast";
import { REGION_LIST } from "@/lib/regional/regions";
import type { RegionCode, TemplateId } from "@/types/domain";

interface ExistingResumeOption {
  id: string;
  title: string;
  version_number: number;
  template_id: TemplateId;
  is_locked: boolean;
  revision: number;
}

interface ExistingAppOption {
  id: string;
  job_title: string;
  target_region: RegionCode;
}

export function TemplatesGallery({
  defaultRegion,
  resumes,
  applications,
}: {
  defaultRegion: RegionCode;
  resumes: ExistingResumeOption[];
  applications: ExistingAppOption[];
}) {
  const router = useRouter();
  const [region, setRegion] = React.useState<RegionCode>(defaultRegion);
  const [previewTpl, setPreviewTpl] = React.useState<TemplateMetadata | null>(null);
  const [targetResumeId, setTargetResumeId] = React.useState<string>(
    resumes.find((r) => !r.is_locked)?.id ?? ""
  );
  const [applyingId, setApplyingId] = React.useState<TemplateId | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const editableResumes = resumes.filter((r) => !r.is_locked);

  async function applyTemplate(templateId: TemplateId) {
    setError(null);
    setFeedback(null);

    // If user has selected an editable existing resume, update it directly & open Resume Studio!
    const selectedResume = editableResumes.find((r) => r.id === targetResumeId);
    if (selectedResume) {
      setApplyingId(templateId);
      try {
        const res = await fetch(`/api/v1/resumes/${selectedResume.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedRevision: selectedResume.revision,
            templateId,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error?.message ?? "Could not switch template.");
        }
        setFeedback(`Applied "${TEMPLATE_REGISTRY.find((t) => t.id === templateId)?.name}" to ${selectedResume.title}. Opening Resume Studio...`);
        router.push(`/resume-studio?resumeId=${selectedResume.id}`);
        router.refresh();
        return;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not apply template.");
      } finally {
        setApplyingId(null);
      }
      return;
    }

    // Otherwise launch Resume Studio for the latest application with template preselected
    if (applications[0]) {
      router.push(`/resume-studio?applicationId=${applications[0].id}&templateId=${templateId}`);
      return;
    }

    // Or start a new application with this template remembered
    router.push(`/applications/new?templateId=${templateId}`);
  }

  // Close modal on Escape
  React.useEffect(() => {
    if (!previewTpl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewTpl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewTpl]);

  return (
    <div className="space-y-6">
      {/* Controls strip */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-ur-slate">
              <span>Preview region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="h-9 rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs font-medium text-ur-ink focus:border-ur-emerald focus:outline-none"
              >
                {REGION_LIST.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.docTerm} · {r.paperSize})
                  </option>
                ))}
              </select>
            </label>

            {editableResumes.length > 0 && (
              <label className="flex items-center gap-2 text-xs font-medium text-ur-slate">
                <span>Apply to</span>
                <select
                  value={targetResumeId}
                  onChange={(e) => setTargetResumeId(e.target.value)}
                  className="h-9 max-w-[240px] rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs font-medium text-ur-ink focus:border-ur-emerald focus:outline-none"
                >
                  {editableResumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} (v{r.version_number})
                    </option>
                  ))}
                  <option value="">Create new CV draft…</option>
                </select>
              </label>
            )}
          </div>

          <Badge variant="emerald" className="w-fit">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            All 5 templates active
          </Badge>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
          {feedback}
        </div>
      )}

      {/* Template grid with real scaled live AST previews */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {TEMPLATE_REGISTRY.map((tpl) => {
          const sampleAst = buildSampleAstForTemplate(tpl.id, region);
          const isCurrent =
            editableResumes.find((r) => r.id === targetResumeId)?.template_id === tpl.id;
          const isApplying = applyingId === tpl.id;

          return (
            <Card
              key={tpl.id}
              className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-ur-emerald/45 hover:shadow-[0_14px_34px_rgba(23,76,60,0.09)]"
            >
              {/* Scaled miniature live AST preview */}
              <button
                type="button"
                onClick={() => setPreviewTpl(tpl)}
                aria-label={`Preview ${tpl.name} template`}
                className="relative h-[260px] w-full overflow-hidden border-b border-ur-border bg-ur-canvas p-3 text-left focus-visible:outline-offset-[-2px]"
              >
                <div
                  className="pointer-events-none origin-top-left"
                  style={{ width: "215%", transform: "scale(0.465)" }}
                >
                  <ResumePreview ast={sampleAst} />
                </div>
                <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-ur-canvas via-ur-canvas/70 to-transparent" />
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-ur-border bg-ur-surface/95 px-2.5 py-1 text-xs font-medium text-ur-ink opacity-95 shadow-xs backdrop-blur transition-colors group-hover:border-ur-forest/35 group-hover:text-ur-forest">
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Full preview
                </span>
              </button>

              <CardHeader className="pb-3">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={isCurrent ? "forest" : "emerald"}>
                    {isCurrent ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Active on CV
                      </>
                    ) : (
                      "Ready · PDF & DOCX"
                    )}
                  </Badge>
                  <Badge variant="neutral">{tpl.fontStyle}</Badge>
                </div>
                <CardTitle className="text-base">{tpl.name}</CardTitle>
                <CardDescription className="text-xs">{tpl.description}</CardDescription>
              </CardHeader>

              <CardContent className="mt-auto space-y-4 pt-0">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-ur-slate">Best for: {tpl.bestFor}</p>
                  <ul className="space-y-1 pt-1 text-[11px] text-ur-ink">
                    {tpl.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-ur-emerald"
                          aria-hidden="true"
                        />
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setPreviewTpl(tpl)}
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    disabled={applyingId !== null}
                    onClick={() => applyTemplate(tpl.id)}
                  >
                    {isApplying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isCurrent ? "Open" : "Use template"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Full-size Preview Modal */}
      {previewTpl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${previewTpl.name} template preview`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ur-ink/55 p-4 backdrop-blur-xs"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-ur-border bg-ur-canvas shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ur-border bg-ur-surface px-5 py-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-bold text-ur-ink">
                    {previewTpl.name}
                  </h2>
                  <Badge variant="emerald">{previewTpl.fontStyle}</Badge>
                </div>
                <p className="text-xs text-ur-slate">
                  Sample data preview · {region} ({samplePaperLabel(region)}) · Faithful to PDF &amp; DOCX export
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={applyingId !== null}
                  onClick={() => applyTemplate(previewTpl.id)}
                >
                  Use this template
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Close preview"
                  onClick={() => setPreviewTpl(null)}
                  className="h-9 w-9"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 sm:p-8">
              <ResumePreview ast={buildSampleAstForTemplate(previewTpl.id, region)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function samplePaperLabel(region: RegionCode) {
  return REGION_LIST.find((r) => r.code === region)?.paperSize ?? "A4";
}
