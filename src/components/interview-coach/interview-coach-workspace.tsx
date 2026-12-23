"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Sparkles,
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
import { REGION_LIST } from "@/lib/regional/regions";
import { useUiStore } from "@/lib/stores/ui-store";
import type { RegionCode } from "@/types/domain";

interface SessionSummary {
  id: string;
  job_title: string;
  target_region: string;
  status: string;
  created_at: string;
}

interface FeedbackRow {
  relevance_score: number;
  clarity_score: number;
  specificity_score: number;
  structure_score: number;
  evidence_score: number;
  star_breakdown: { situation?: string; task?: string; action?: string; result?: string };
  strengths: string[];
  improvements: string[];
  suggested_rewrite_outline?: string | null;
}

interface QuestionRow {
  id: string;
  sort_order: number;
  category: string;
  question_text: string;
  intent_explanation: string | null;
  star_hints: { situation?: string; task?: string; action?: string; result?: string } | null;
  interview_answers: Array<{
    id: string;
    answer_text: string;
    interview_feedback: FeedbackRow[];
  }>;
}

interface FinalReport {
  overallReadinessNote: string;
  strengths: string[];
  improvementAreas: string[];
  practiceQuestions: string[];
}

export function InterviewCoachWorkspace({
  applications,
}: {
  applications: Array<{ id: string; job_title: string; target_region: RegionCode }>;
}) {
  const queryClient = useQueryClient();
  const setAssistantContext = useUiStore((s) => s.setAssistantContext);

  React.useEffect(() => {
    setAssistantContext("interview_coach");
  }, [setAssistantContext]);

  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);
  const [selectedAppId, setSelectedAppId] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("");
  const [jobDescription, setJobDescription] = React.useState("");
  const [region, setRegion] = React.useState<RegionCode>("GB");
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [qIndex, setQIndex] = React.useState(0);
  const [answerDraft, setAnswerDraft] = React.useState("");
  const [showStar, setShowStar] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [completing, setCompleting] = React.useState(false);

  const { data: sessionsList } = useQuery<SessionSummary[]>({
    queryKey: ["interviews"],
    queryFn: async () => {
      const res = await fetch("/api/v1/interviews");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load sessions");
      return json.data.sessions as SessionSummary[];
    },
  });

  const { data: activeBundle, refetch: refetchActive } = useQuery<{
    session: { id: string; job_title: string; status: string; final_report: FinalReport | null };
    questions: QuestionRow[];
  }>({
    queryKey: ["interview", activeSessionId],
    enabled: Boolean(activeSessionId),
    queryFn: async () => {
      const res = await fetch(`/api/v1/interviews/${activeSessionId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load session");
      return json.data;
    },
  });

  const activeQuestions = activeBundle?.questions ?? [];
  const currentQ = activeQuestions[qIndex];
  const currentAns = currentQ?.interview_answers?.[0];
  const currentFeedback = currentAns?.interview_feedback?.[0];

  React.useEffect(() => {
    setAnswerDraft(currentAns?.answer_text ?? "");
  }, [currentQ?.id, currentAns?.answer_text]);

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (jobTitle.trim().length < 2) {
      setError("Enter a job title to tailor your interview questions.");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/v1/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: selectedAppId || null,
          jobTitle: jobTitle.trim(),
          jobDescription: jobDescription.trim(),
          targetRegion: region,
          questionCount: 6,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not start session.");
      setActiveSessionId(json.data.session.id);
      setQIndex(0);
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start session.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSubmitAnswer() {
    if (!activeSessionId || !currentQ) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/v1/interviews/${activeSessionId}/questions/${currentQ.id}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answerText: answerDraft }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not evaluate answer.");
      await refetchActive();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not evaluate answer.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompleteSession() {
    if (!activeSessionId) return;
    setError(null);
    setCompleting(true);
    try {
      const res = await fetch(`/api/v1/interviews/${activeSessionId}/complete`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not generate report.");
      await refetchActive();
      queryClient.invalidateQueries({ queryKey: ["interviews"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate report.");
    } finally {
      setCompleting(false);
    }
  }

  if (activeSessionId && activeBundle) {
    const finalReport = activeBundle.session.final_report;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => setActiveSessionId(null)}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All sessions
          </Button>
          <Badge variant="forest">
            Question {qIndex + 1} of {activeQuestions.length}
          </Badge>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </div>
        )}

        {finalReport && (
          <Card className="border-ur-emerald/35 bg-[var(--ur-emerald-bg)]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-5 w-5 text-ur-emerald" aria-hidden="true" />
                Final Preparation Report
              </CardTitle>
              <CardDescription className="text-ur-ink">
                {finalReport.overallReadinessNote}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 text-xs md:grid-cols-3">
              <div>
                <p className="mb-1.5 font-semibold text-ur-ink">Strengths</p>
                <ul className="list-disc space-y-1 pl-4 text-ur-slate">
                  {finalReport.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1.5 font-semibold text-ur-ink">Focus areas</p>
                <ul className="list-disc space-y-1 pl-4 text-ur-slate">
                  {finalReport.improvementAreas.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1.5 font-semibold text-ur-ink">Next questions to practise</p>
                <ul className="list-disc space-y-1 pl-4 text-ur-slate">
                  {finalReport.practiceQuestions.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        )}

        {currentQ && (
          <Card>
            <CardHeader>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Badge variant="emerald">{currentQ.category.replace(/_/g, " ")}</Badge>
                <span className="text-xs text-ur-slate">{activeBundle.session.job_title}</span>
              </div>
              <CardTitle className="text-xl leading-snug">{currentQ.question_text}</CardTitle>
              {currentQ.intent_explanation && (
                <CardDescription>{currentQ.intent_explanation}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {currentQ.star_hints && (
                <div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowStar((v) => !v)}
                  >
                    {showStar ? "Hide STAR guide" : "Show STAR reminder"}
                  </Button>
                  {showStar && (
                    <div className="mt-2 grid gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs sm:grid-cols-2">
                      <p><strong>Situation:</strong> {currentQ.star_hints.situation}</p>
                      <p><strong>Task:</strong> {currentQ.star_hints.task}</p>
                      <p><strong>Action:</strong> {currentQ.star_hints.action}</p>
                      <p><strong>Result:</strong> {currentQ.star_hints.result}</p>
                    </div>
                  )}
                </div>
              )}

              <textarea
                rows={6}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Write your answer naturally, grounding it in a real example..."
                className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={qIndex === 0}
                    onClick={() => setQIndex((i) => Math.max(0, i - 1))}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={qIndex >= activeQuestions.length - 1}
                    onClick={() => setQIndex((i) => Math.min(activeQuestions.length - 1, i + 1))}
                  >
                    Next
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={handleSubmitAnswer}
                    disabled={submitting || answerDraft.trim().length < 10}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )}
                    Get feedback
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={handleCompleteSession}
                    disabled={completing}
                  >
                    {completing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Finish &amp; report
                  </Button>
                </div>
              </div>

              {currentFeedback && (
                <div className="space-y-3 rounded-xl border border-ur-border bg-ur-canvas p-4 text-xs">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {[
                      ["Relevance", currentFeedback.relevance_score],
                      ["Clarity", currentFeedback.clarity_score],
                      ["Specificity", currentFeedback.specificity_score],
                      ["Structure", currentFeedback.structure_score],
                      ["Evidence", currentFeedback.evidence_score],
                    ].map(([label, score]) => (
                      <div key={String(label)} className="rounded-lg bg-ur-surface p-2 text-center">
                        <p className="text-[10px] text-ur-slate">{label}</p>
                        <p className="font-display text-sm font-bold text-ur-forest">
                          {score}/5
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="font-semibold text-ur-emerald-text">Strengths</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-ur-ink">
                        {currentFeedback.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--ur-amber-text)]">Focus improvements</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-ur-ink">
                        {currentFeedback.improvements.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Start a practice session</CardTitle>
          <CardDescription>
            Choose an existing application or enter any role to generate 6 tailored questions
            across behavioural, technical, situational, and experience-specific categories.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleStartSession} className="space-y-3">
            {error && (
              <p role="alert" className="rounded-lg bg-ur-rose-bg px-3 py-2 text-xs text-[var(--ur-rose-text)]">
                {error}
              </p>
            )}
            {applications.length > 0 && (
              <select
                value={selectedAppId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedAppId(id);
                  const found = applications.find((a) => a.id === id);
                  if (found) {
                    setJobTitle(found.job_title);
                    setRegion(found.target_region);
                  }
                }}
                aria-label="Link to existing application"
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
              >
                <option value="">Standalone practice session (or pick an application)</option>
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.job_title} ({a.target_region})
                  </option>
                ))}
              </select>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Job title (e.g. Service Desk Analyst)"
                className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
              />
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionCode)}
                className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
              >
                {REGION_LIST.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Optional: paste the job description if not linked to an application"
              className="w-full rounded-[10px] border border-ur-border bg-ur-surface p-3 text-sm"
            />
            <Button type="submit" disabled={creating}>
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              )}
              {creating ? "Generating questions..." : "Practise interview"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {(sessionsList?.length ?? 0) > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-semibold text-ur-ink">Saved sessions</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {sessionsList?.map((s) => (
              <Card key={s.id}>
                <CardContent className="flex items-center justify-between gap-2 p-4">
                  <div>
                    <p className="font-medium text-ur-ink">{s.job_title}</p>
                    <p className="text-xs text-ur-slate">
                      {s.target_region} · {new Date(s.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={s.status === "completed" ? "emerald" : "neutral"}>
                      {s.status.replace(/_/g, " ")}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => setActiveSessionId(s.id)}>
                      Open
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
