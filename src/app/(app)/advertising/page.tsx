"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Megaphone, Pause, Play, Upload } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface Campaign {
  id: string;
  name: string;
  title: string;
  description: string;
  media_url: string | null;
  destination_url: string;
  impressions: number;
  clicks: number;
  status: string;
  budget_gbp_pence: number;
}

interface Allowance {
  tier: string;
  activeCount: number;
  activeLimit: number;
  remaining: number;
}

export default function AdvertisingPage() {
  const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
  const [allowance, setAllowance] = React.useState<Allowance | null>(null);
  const [name, setName] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [destinationUrl, setDestinationUrl] = React.useState("");
  const [budgetGbp, setBudgetGbp] = React.useState("0");
  const [mediaUrl, setMediaUrl] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/v1/advertising");
    if (res.ok) {
      const json = await res.json();
      setCampaigns(json.data.campaigns ?? []);
      setAllowance(json.data.allowance ?? null);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleAdMediaUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "ads");
      const res = await fetch("/api/v1/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed.");
      setMediaUrl(json.data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload ad media.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/advertising", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        title,
        description,
        mediaUrl,
        destinationUrl,
        budgetGbp: Number(budgetGbp) || 0,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not create campaign.");
      return;
    }
    setName("");
    setTitle("");
    setDescription("");
    setDestinationUrl("");
    setMediaUrl(null);
    setNotice("Sponsored campaign published and clearly labelled Sponsored.");
    load();
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Advertising Manager"
        title="Sponsored campaigns & analytics"
        description="Promote jobs, courses, or services with image or video creatives. All sponsored items are clearly labelled."
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-ur-rose-bg p-3.5 text-sm text-[var(--ur-rose-text)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3.5 text-sm text-ur-emerald-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-ur-emerald-text" />
              Create sponsored advertisement
            </CardTitle>
            <Badge variant="emerald">
              {allowance?.activeCount ?? 0} / {allowance?.activeLimit ?? 2} active ({allowance?.tier ?? "free"})
            </Badge>
          </div>
          <CardDescription>
            Free accounts include up to 2 active sponsored advertisements (enforced server-side).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaign name" className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm" />
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Advertisement headline" className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm" />
            <input required type="url" value={destinationUrl} onChange={(e) => setDestinationUrl(e.target.value)} placeholder="Destination URL (https://...)" className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm" />
            <input type="number" step="0.01" min="0" value={budgetGbp} onChange={(e) => setBudgetGbp(e.target.value)} placeholder="Budget (GBP)" className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm" />
            <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Clear, honest ad copy..." className="rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm sm:col-span-2" />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-3 text-xs font-medium text-ur-ink hover:border-ur-emerald/45">
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {mediaUrl ? "Creative uploaded (change)" : "Upload ad image or video"}
                <input type="file" accept="image/*,video/mp4,video/webm" onChange={handleAdMediaUpload} className="hidden" />
              </label>
              <Button type="submit" disabled={uploading}>Publish campaign</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {campaigns.map((c) => {
          const ctr = c.impressions > 0 ? ((c.clicks / c.impressions) * 100).toFixed(1) : "0.0";
          const isVideo = Boolean(c.media_url && /\.(mp4|webm|mov)(\?|$)/i.test(c.media_url));
          return (
            <Card key={c.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="lime">Sponsored</Badge>
                  <Badge variant={c.status === "active" ? "emerald" : "neutral"}>{c.status}</Badge>
                </div>
                <CardTitle className="pt-1 text-base">{c.title}</CardTitle>
                <CardDescription className="text-xs">{c.name}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {c.media_url && isVideo ? (
                  <video src={c.media_url} controls className="max-h-48 w-full rounded-xl bg-black" />
                ) : c.media_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.media_url} alt={c.title} className="max-h-48 w-full rounded-xl object-cover" />
                ) : null}
                <p className="text-ur-slate">{c.description}</p>
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-ur-canvas p-2.5 text-center">
                  <div><p className="font-bold text-ur-ink">{c.impressions}</p><p className="text-ur-slate">Impressions</p></div>
                  <div><p className="font-bold text-ur-ink">{c.clicks}</p><p className="text-ur-slate">Clicks</p></div>
                  <div><p className="font-bold text-ur-ink">{ctr}%</p><p className="text-ur-slate">CTR</p></div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await fetch("/api/v1/advertising", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: c.id, status: c.status === "active" ? "paused" : "active" }),
                    });
                    load();
                  }}
                >
                  {c.status === "active" ? <><Pause className="h-3.5 w-3.5" /> Pause</> : <><Play className="h-3.5 w-3.5" /> Resume</>}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
