"use client";

import * as React from "react";
import { Github, Linkedin, Loader2, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ImportedProject {
  id: string;
  source: string;
  name: string;
  raw_description: string;
  ai_cv_description: string | null;
  url: string | null;
  languages: string[];
}

export function ProjectImportsCard() {
  const [projects, setProjects] = React.useState<ImportedProject[]>([]);
  const [source, setSource] = React.useState<"github" | "linkedin">("github");
  const [name, setName] = React.useState("");
  const [rawDescription, setRawDescription] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [languages, setLanguages] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/v1/integrations/projects");
    if (res.ok) {
      const json = await res.json();
      setProjects(json.data.projects ?? []);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !rawDescription.trim()) return;
    setBusy(true);
    try {
      await fetch("/api/v1/integrations/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          projectName: name.trim(),
          rawDescription: rawDescription.trim(),
          url: url.trim() || null,
          languages: languages
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean),
        }),
      });
      setName("");
      setRawDescription("");
      setUrl("");
      setLanguages("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <Github className="h-4 w-4 text-ur-emerald-text" />
          <Linkedin className="h-4 w-4 text-ur-emerald-text" />
          Connect GitHub / LinkedIn Projects for AI CV Generation
        </CardTitle>
        <CardDescription>
          Add project notes or exported repository details below — UpwardRole AI rewrites them
          into factual, ATS-friendly CV descriptions without inventing metrics.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleImport} className="grid gap-3 sm:grid-cols-2">
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as "github" | "linkedin")}
            className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
          >
            <option value="github">GitHub Repository / Project</option>
            <option value="linkedin">LinkedIn Export / Project</option>
          </select>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Project name (e.g. React Analytics Dashboard)"
            className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Repository or LinkedIn URL (optional)"
            className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
          />
          <input
            value={languages}
            onChange={(e) => setLanguages(e.target.value)}
            placeholder="Technologies (e.g. React, TypeScript, SQL)"
            className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
          />
          <textarea
            required
            rows={2}
            value={rawDescription}
            onChange={(e) => setRawDescription(e.target.value)}
            placeholder="Paste raw README/project description to convert into CV wording..."
            className="rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm sm:col-span-2"
          />
          <div>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Import &amp; polish with AI
            </Button>
          </div>
        </form>

        {projects.length > 0 && (
          <div className="space-y-2.5 border-t border-ur-border pt-3">
            {projects.map((p) => (
              <div
                key={p.id}
                className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral" className="uppercase">{p.source}</Badge>
                    <strong className="text-ur-ink">{p.name}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/v1/integrations/projects?projectId=${p.id}`, {
                        method: "DELETE",
                      });
                      load();
                    }}
                    aria-label="Delete project"
                    className="text-ur-slate hover:text-ur-rose"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-ur-ink">{p.ai_cv_description || p.raw_description}</p>
                {p.languages.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {p.languages.map((l) => (
                      <Badge key={l} variant="emerald">{l}</Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
