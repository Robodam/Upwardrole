"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, FilePlus2, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import type { TemplateId } from "@/types/domain";

export function ResumeLauncher({
  applicationId,
  initialTemplateId,
}: {
  applicationId: string;
  initialTemplateId?: TemplateId;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"blank" | "ai" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function launch(mode: "blank" | "ai") {
    setError(null);
    setBusy(mode);
    try {
      const endpoint =
        mode === "ai"
          ? `/api/v1/applications/${applicationId}/resumes/generate`
          : `/api/v1/applications/${applicationId}/resumes`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initialTemplateId ? { templateId: initialTemplateId } : {}),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not create draft CV.");
      router.push(`/resume-studio?resumeId=${json.data.resume.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create draft CV.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3 text-sm text-[var(--ur-rose-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Tailor with AI (Recommended)
            </CardTitle>
            <CardDescription>
              Rewrites summary and experience wording for this role using only your confirmed
              Career Profile facts. Flags any ungrounded numbers automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => launch("ai")} disabled={busy !== null}>
              {busy === "ai" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              Generate tailored draft
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FilePlus2 className="h-4 w-4 text-ur-forest" aria-hidden="true" />
              Start from Career Profile
            </CardTitle>
            <CardDescription>
              Creates an editable draft directly from your saved profile sections with zero AI
              rewrites.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => launch("blank")} disabled={busy !== null}>
              {busy === "blank" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              )}
              Create blank draft
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
