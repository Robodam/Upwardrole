"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileUp,
  Loader2,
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
import { useUiStore } from "@/lib/stores/ui-store";
import type { CareerEntity } from "@/lib/career-profile/schemas";

interface ProfileRecord {
  id: string;
  headline: string;
  professional_summary: string;
  summary_origin: string;
  summary_status: string;
  contact_email: string | null;
  phone: string | null;
  location_display: string | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  completeness_score: number;
}

interface GenericRow {
  id: string;
  origin: string;
  review_status: "confirmed" | "pending_review" | "rejected";
  [key: string]: unknown;
}

interface CareerPayload {
  careerProfile: ProfileRecord;
  experiences: GenericRow[];
  achievements: GenericRow[];
  skills: GenericRow[];
  education: GenericRow[];
  certifications: GenericRow[];
  projects: GenericRow[];
  volunteering: GenericRow[];
}

function ProvenanceBadge({ status, origin }: { status: string; origin: string }) {
  if (status === "pending_review") {
    return (
      <Badge variant="amber">
        {origin === "uploaded_parsed" ? "From upload · Review" : "AI suggestion · Review"}
      </Badge>
    );
  }
  if (status === "rejected") {
    return <Badge variant="rose">Rejected</Badge>;
  }
  return (
    <Badge variant="emerald">
      <Check className="h-3 w-3" aria-hidden="true" />
      Confirmed
    </Badge>
  );
}

export function CareerProfileWorkspace({ autoOpenImport = false }: { autoOpenImport?: boolean }) {
  const queryClient = useQueryClient();
  const setAssistantContext = useUiStore((s) => s.setAssistantContext);

  React.useEffect(() => {
    setAssistantContext("career_profile");
  }, [setAssistantContext]);

  const { data, isLoading, error } = useQuery<CareerPayload>({
    queryKey: ["career-profile"],
    queryFn: async () => {
      const res = await fetch("/api/v1/career-profile");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load profile");
      return json.data as CareerPayload;
    },
  });

  // Core summary form state
  const [headline, setHeadline] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [summarySavedMsg, setSummarySavedMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (data?.careerProfile) {
      setHeadline(data.careerProfile.headline ?? "");
      setSummary(data.careerProfile.professional_summary ?? "");
      setLocation(data.careerProfile.location_display ?? "");
      setPhone(data.careerProfile.phone ?? "");
    }
  }, [data?.careerProfile]);

  const saveSummary = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/career-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline,
          professional_summary: summary,
          summary_status: "confirmed",
          location_display: location || null,
          phone: phone || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not save summary");
      return json.data;
    },
    onSuccess: () => {
      setSummarySavedMsg("Saved as confirmed");
      queryClient.invalidateQueries({ queryKey: ["career-profile"] });
      setTimeout(() => setSummarySavedMsg(null), 3000);
    },
  });

  // Import panel state
  const [showImport, setShowImport] = React.useState(autoOpenImport);
  const [pasteText, setPasteText] = React.useState("");
  const [importStatus, setImportStatus] = React.useState<string | null>(null);
  const [importError, setImportError] = React.useState<string | null>(null);
  const [importLoading, setImportLoading] = React.useState(false);
  const [followUps, setFollowUps] = React.useState<string[]>([]);

  async function handleFileUpload(file: File) {
    setImportError(null);
    setImportStatus("Uploading and reading document...");
    setImportLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const upRes = await fetch("/api/v1/career-profile/upload", {
        method: "POST",
        body: fd,
      });
      const upJson = await upRes.json();
      if (!upRes.ok) {
        throw new Error(upJson?.error?.message ?? "Upload failed");
      }

      setImportStatus("Extracting structured experience for your review...");
      const exRes = await fetch("/api/v1/career-profile/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: upJson.data.file.id }),
      });
      const exJson = await exRes.json();
      if (!exRes.ok) {
        throw new Error(exJson?.error?.message ?? "Extraction failed");
      }

      setFollowUps(exJson.data.followUpQuestions ?? []);
      setImportStatus(
        `Staged ${exJson.data.stagedCount} items for review. Nothing is confirmed until you approve it.`
      );
      queryClient.invalidateQueries({ queryKey: ["career-profile"] });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed.");
      setImportStatus(null);
    } finally {
      setImportLoading(false);
    }
  }

  async function handlePasteExtract(e: React.FormEvent) {
    e.preventDefault();
    if (pasteText.trim().length < 40) {
      setImportError("Please paste at least 40 characters of CV text.");
      return;
    }
    setImportError(null);
    setImportStatus("Extracting structured experience for your review...");
    setImportLoading(true);
    try {
      const exRes = await fetch("/api/v1/career-profile/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: pasteText }),
      });
      const exJson = await exRes.json();
      if (!exRes.ok) {
        throw new Error(exJson?.error?.message ?? "Extraction failed");
      }
      setFollowUps(exJson.data.followUpQuestions ?? []);
      setPasteText("");
      setImportStatus(
        `Staged ${exJson.data.stagedCount} items for review. Nothing is confirmed until you approve it.`
      );
      queryClient.invalidateQueries({ queryKey: ["career-profile"] });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Extraction failed.");
      setImportStatus(null);
    } finally {
      setImportLoading(false);
    }
  }

  // Generic item mutations (approve / reject / delete / create)
  const updateItem = useMutation({
    mutationFn: async (args: {
      entity: CareerEntity;
      id: string;
      patch: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/v1/career-profile/${args.entity}/${args.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args.patch),
      });
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["career-profile"] }),
  });

  const deleteItem = useMutation({
    mutationFn: async (args: { entity: CareerEntity; id: string }) => {
      const res = await fetch(`/api/v1/career-profile/${args.entity}/${args.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["career-profile"] }),
  });

  const createItem = useMutation({
    mutationFn: async (args: {
      entity: CareerEntity;
      payload: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/v1/career-profile/${args.entity}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(args.payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not add item");
      return json.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["career-profile"] }),
  });

  // Quick-add form states
  const [newExpTitle, setNewExpTitle] = React.useState("");
  const [newExpEmployer, setNewExpEmployer] = React.useState("");
  const [newExpBullets, setNewExpBullets] = React.useState("");

  const [newSkillName, setNewSkillName] = React.useState("");
  const [newSkillCategory, setNewSkillCategory] = React.useState("technical");

  const [newAchStatement, setNewAchStatement] = React.useState("");
  const [newEduInstitution, setNewEduInstitution] = React.useState("");
  const [newEduQual, setNewEduQual] = React.useState("");

  const [newCertName, setNewCertName] = React.useState("");
  const [newCertIssuer, setNewCertIssuer] = React.useState("");

  const [newProjName, setNewProjName] = React.useState("");
  const [newProjSummary, setNewProjSummary] = React.useState("");

  const [newVolRole, setNewVolRole] = React.useState("");
  const [newVolOrg, setNewVolOrg] = React.useState("");

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-ur-surface" />
        <div className="h-48 animate-pulse rounded-2xl bg-ur-surface" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 p-6 text-sm text-[var(--ur-rose-text)]">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{error instanceof Error ? error.message : "Could not load Career Profile."}</span>
        </CardContent>
      </Card>
    );
  }

  const completeness = data.careerProfile?.completeness_score ?? 0;

  return (
    <div className="space-y-6">
      {/* Completeness + Import action bar */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-medium text-ur-ink">Profile completeness</span>
              <span className="font-display font-bold text-ur-forest">{completeness}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-ur-surface-muted">
              <div
                className="h-full rounded-full bg-ur-emerald transition-all duration-300"
                style={{ width: `${completeness}%` }}
              />
            </div>
          </div>
          <Button
            variant={showImport ? "secondary" : "default"}
            onClick={() => setShowImport((v) => !v)}
            className="shrink-0"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {showImport ? "Hide CV import" : "Import existing CV"}
          </Button>
        </CardContent>
      </Card>

      {/* CV Upload / Paste Extractor Panel */}
      {showImport && (
        <Card className="border-ur-emerald/35">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Extract from existing CV
            </CardTitle>
            <CardDescription>
              Upload a text-based PDF/DOCX (max 5 MB) or paste your CV text. Extracted items are
              staged as <strong>Needs review</strong> so you stay in control.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {importError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{importError}</span>
              </div>
            )}
            {importStatus && (
              <div className="flex items-start gap-2 rounded-[10px] border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
                {importLoading ? (
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{importStatus}</span>
              </div>
            )}
            {followUps.length > 0 && (
              <div className="rounded-xl border border-ur-amber/35 bg-ur-amber-bg p-3.5 text-xs text-[var(--ur-amber-text)]">
                <p className="font-semibold">Follow-up questions to strengthen your evidence:</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  {followUps.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-dashed border-ur-border bg-ur-canvas p-4">
                <p className="text-sm font-medium text-ur-ink">Upload PDF or DOCX</p>
                <p className="mt-1 text-xs text-ur-slate">
                  Stored privately in your encrypted workspace bucket.
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-ur-border bg-ur-surface px-3 py-2 text-xs font-medium text-ur-ink hover:bg-ur-surface-muted">
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Choose file
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    disabled={importLoading}
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <form onSubmit={handlePasteExtract} className="space-y-2">
                <label htmlFor="cv-paste" className="text-sm font-medium text-ur-ink">
                  Or paste CV text
                </label>
                <textarea
                  id="cv-paste"
                  rows={4}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste your current CV text here..."
                  className="w-full rounded-[10px] border border-ur-border bg-ur-surface p-2.5 text-xs focus:border-ur-emerald focus:outline-none"
                />
                <Button type="submit" size="sm" disabled={importLoading || pasteText.trim().length < 40}>
                  {importLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  Extract for review
                </Button>
              </form>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary & Contact */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Summary &amp; contact</CardTitle>
            <ProvenanceBadge
              status={data.careerProfile.summary_status}
              origin={data.careerProfile.summary_origin}
            />
          </div>
          <CardDescription>Your core professional identity reused across applications.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Headline (e.g. Senior Customer Operations Lead)"
              aria-label="Headline"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City & country (e.g. Manchester, UK)"
              aria-label="Location"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
            />
          </div>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number (optional)"
            aria-label="Phone"
            className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none sm:w-1/2"
          />
          <textarea
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Write a concise summary grounded in your real experience..."
            aria-label="Professional summary"
            className="w-full rounded-[10px] border border-ur-border bg-ur-surface p-3 text-sm focus:border-ur-emerald focus:outline-none"
          />
          <div className="flex items-center gap-3">
            <Button
              type="button"
              onClick={() => saveSummary.mutate()}
              disabled={saveSummary.isPending}
            >
              {saveSummary.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Save &amp; confirm summary
            </Button>
            {summarySavedMsg && (
              <span className="text-xs font-medium text-ur-emerald-text">{summarySavedMsg}</span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Experience */}
      <Card>
        <CardHeader>
          <CardTitle>Experience ({data.experiences.length})</CardTitle>
          <CardDescription>Employment history and responsibilities.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.experiences.map((exp) => (
            <div key={exp.id} className="rounded-xl border border-ur-border bg-ur-canvas p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-ur-ink">{String(exp.job_title)}</p>
                  <p className="text-xs text-ur-slate">
                    {String(exp.employer)}
                    {exp.start_date ? ` · ${String(exp.start_date)}` : ""}
                    {exp.end_date ? ` – ${String(exp.end_date)}` : exp.is_current ? " – Present" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <ProvenanceBadge status={exp.review_status} origin={exp.origin} />
                  {exp.review_status !== "confirmed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateItem.mutate({
                          entity: "experiences",
                          id: exp.id,
                          patch: { review_status: "confirmed" },
                        })
                      }
                    >
                      Approve
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-ur-slate hover:text-ur-rose"
                    aria-label="Delete experience"
                    onClick={() => deleteItem.mutate({ entity: "experiences", id: exp.id })}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
              {Array.isArray(exp.responsibilities) && exp.responsibilities.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ur-ink">
                  {exp.responsibilities.map((r, i) => (
                    <li key={i}>{String(r)}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newExpTitle.trim() || !newExpEmployer.trim()) return;
              createItem.mutate(
                {
                  entity: "experiences",
                  payload: {
                    job_title: newExpTitle.trim(),
                    employer: newExpEmployer.trim(),
                    responsibilities: newExpBullets
                      .split("\n")
                      .map((l) => l.trim())
                      .filter(Boolean),
                  },
                },
                {
                  onSuccess: () => {
                    setNewExpTitle("");
                    setNewExpEmployer("");
                    setNewExpBullets("");
                  },
                }
              );
            }}
            className="space-y-2 rounded-xl border border-dashed border-ur-border p-4"
          >
            <p className="text-xs font-medium text-ur-slate">Add role</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newExpTitle}
                onChange={(e) => setNewExpTitle(e.target.value)}
                placeholder="Job title"
                className="h-9 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
              />
              <input
                type="text"
                value={newExpEmployer}
                onChange={(e) => setNewExpEmployer(e.target.value)}
                placeholder="Employer"
                className="h-9 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={newExpBullets}
              onChange={(e) => setNewExpBullets(e.target.value)}
              placeholder="Key responsibilities (one per line)"
              className="w-full rounded-[10px] border border-ur-border bg-ur-surface p-2.5 text-xs"
            />
            <Button type="submit" size="sm" variant="secondary">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add experience
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Skills */}
      <Card>
        <CardHeader>
          <CardTitle>Skills ({data.skills.length})</CardTitle>
          <CardDescription>Technical, tool, language, and transferable strengths.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {data.skills.map((skill) => (
              <div
                key={skill.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-2.5 py-1.5 text-xs"
              >
                <span className="font-medium text-ur-ink">{String(skill.name)}</span>
                <span className="text-ur-slate">({String(skill.category)})</span>
                {skill.review_status !== "confirmed" && (
                  <button
                    type="button"
                    onClick={() =>
                      updateItem.mutate({
                        entity: "skills",
                        id: skill.id,
                        patch: { review_status: "confirmed" },
                      })
                    }
                    className="ml-1 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-ur-forest"
                  >
                    Approve
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${String(skill.name)}`}
                  onClick={() => deleteItem.mutate({ entity: "skills", id: skill.id })}
                  className="text-ur-slate hover:text-ur-rose"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSkillName.trim()) return;
              createItem.mutate(
                {
                  entity: "skills",
                  payload: { name: newSkillName.trim(), category: newSkillCategory },
                },
                { onSuccess: () => setNewSkillName("") }
              );
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add a skill (e.g. Stakeholder management)"
              className="h-9 flex-1 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
            />
            <select
              value={newSkillCategory}
              onChange={(e) => setNewSkillCategory(e.target.value)}
              className="h-9 rounded-[10px] border border-ur-border bg-ur-surface px-2.5 text-sm"
            >
              <option value="technical">Technical</option>
              <option value="transferable">Transferable</option>
              <option value="tool">Tool</option>
              <option value="language">Language</option>
              <option value="soft">Soft skill</option>
            </select>
            <Button type="submit" size="sm" variant="secondary">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle>Achievements ({data.achievements.length})</CardTitle>
          <CardDescription>Concrete outcomes that back up your job matches.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.achievements.map((ach) => (
            <div
              key={ach.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3 text-sm"
            >
              <span className="flex-1 text-ur-ink">{String(ach.statement)}</span>
              <div className="flex items-center gap-1.5">
                <ProvenanceBadge status={ach.review_status} origin={ach.origin} />
                {ach.review_status !== "confirmed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateItem.mutate({
                        entity: "achievements",
                        id: ach.id,
                        patch: { review_status: "confirmed" },
                      })
                    }
                  >
                    Approve
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-ur-slate hover:text-ur-rose"
                  aria-label="Delete achievement"
                  onClick={() => deleteItem.mutate({ entity: "achievements", id: ach.id })}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newAchStatement.trim().length < 3) return;
              createItem.mutate(
                { entity: "achievements", payload: { statement: newAchStatement.trim() } },
                { onSuccess: () => setNewAchStatement("") }
              );
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newAchStatement}
              onChange={(e) => setNewAchStatement(e.target.value)}
              placeholder="e.g. Reduced average ticket response time by 20% over 6 months"
              className="h-9 flex-1 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
            />
            <Button type="submit" size="sm" variant="secondary">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Education, Certifications, Projects, Volunteering */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Education ({data.education.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.education.map((edu) => (
              <div key={edu.id} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-ur-ink">{String(edu.qualification)}</p>
                  <p className="text-ur-slate">{String(edu.institution)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteItem.mutate({ entity: "education", id: edu.id })}
                  className="text-ur-slate hover:text-ur-rose"
                  aria-label="Delete education"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newEduInstitution.trim() || !newEduQual.trim()) return;
                createItem.mutate(
                  {
                    entity: "education",
                    payload: {
                      institution: newEduInstitution.trim(),
                      qualification: newEduQual.trim(),
                    },
                  },
                  {
                    onSuccess: () => {
                      setNewEduInstitution("");
                      setNewEduQual("");
                    },
                  }
                );
              }}
              className="space-y-2 pt-2"
            >
              <input
                type="text"
                value={newEduQual}
                onChange={(e) => setNewEduQual(e.target.value)}
                placeholder="Qualification (e.g. BSc Computer Science)"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <input
                type="text"
                value={newEduInstitution}
                onChange={(e) => setNewEduInstitution(e.target.value)}
                placeholder="Institution"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add education
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Certifications ({data.certifications.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.certifications.map((cert) => (
              <div key={cert.id} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-ur-ink">{String(cert.name)}</p>
                  <p className="text-ur-slate">{String(cert.issuer ?? "")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteItem.mutate({ entity: "certifications", id: cert.id })}
                  className="text-ur-slate hover:text-ur-rose"
                  aria-label="Delete certification"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCertName.trim()) return;
                createItem.mutate(
                  {
                    entity: "certifications",
                    payload: {
                      name: newCertName.trim(),
                      issuer: newCertIssuer.trim() || null,
                    },
                  },
                  {
                    onSuccess: () => {
                      setNewCertName("");
                      setNewCertIssuer("");
                    },
                  }
                );
              }}
              className="space-y-2 pt-2"
            >
              <input
                type="text"
                value={newCertName}
                onChange={(e) => setNewCertName(e.target.value)}
                placeholder="Certification name"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <input
                type="text"
                value={newCertIssuer}
                onChange={(e) => setNewCertIssuer(e.target.value)}
                placeholder="Issuer (optional)"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add certification
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Projects ({data.projects.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.projects.map((proj) => (
              <div key={proj.id} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-ur-ink">{String(proj.name)}</p>
                  <p className="text-ur-slate">{String(proj.summary ?? "")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteItem.mutate({ entity: "projects", id: proj.id })}
                  className="text-ur-slate hover:text-ur-rose"
                  aria-label="Delete project"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newProjName.trim()) return;
                createItem.mutate(
                  {
                    entity: "projects",
                    payload: {
                      name: newProjName.trim(),
                      summary: newProjSummary.trim() || null,
                    },
                  },
                  {
                    onSuccess: () => {
                      setNewProjName("");
                      setNewProjSummary("");
                    },
                  }
                );
              }}
              className="space-y-2 pt-2"
            >
              <input
                type="text"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder="Project name"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <input
                type="text"
                value={newProjSummary}
                onChange={(e) => setNewProjSummary(e.target.value)}
                placeholder="Short summary (optional)"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add project
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Volunteering ({data.volunteering.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.volunteering.map((vol) => (
              <div key={vol.id} className="flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-ur-ink">{String(vol.role)}</p>
                  <p className="text-ur-slate">{String(vol.organisation)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteItem.mutate({ entity: "volunteering", id: vol.id })}
                  className="text-ur-slate hover:text-ur-rose"
                  aria-label="Delete volunteering"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newVolRole.trim() || !newVolOrg.trim()) return;
                createItem.mutate(
                  {
                    entity: "volunteering",
                    payload: {
                      role: newVolRole.trim(),
                      organisation: newVolOrg.trim(),
                    },
                  },
                  {
                    onSuccess: () => {
                      setNewVolRole("");
                      setNewVolOrg("");
                    },
                  }
                );
              }}
              className="space-y-2 pt-2"
            >
              <input
                type="text"
                value={newVolRole}
                onChange={(e) => setNewVolRole(e.target.value)}
                placeholder="Role"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <input
                type="text"
                value={newVolOrg}
                onChange={(e) => setNewVolOrg(e.target.value)}
                placeholder="Organisation"
                className="h-9 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add volunteering
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
