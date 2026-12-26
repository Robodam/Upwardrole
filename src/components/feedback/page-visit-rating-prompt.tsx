"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function getFeatureKey(pathname: string): string {
  const seg = pathname.split("/").filter(Boolean)[0] ?? "overview";
  return seg.replace(/[^a-z0-9_-]/gi, "_").slice(0, 60);
}

/**
 * Compact, non-blocking 1–5 star rating prompt triggered once per genuine route visit.
 * Dismiss/Skip hides it strictly for the current visit — navigating to a page again
 * creates a new visit opportunity.
 */
export function PageVisitRatingPrompt() {
  const pathname = usePathname();
  const [dismissedForPath, setDismissedForPath] = React.useState<string | null>(null);
  const [expanded, setExpanded] = React.useState(false);
  const [rating, setRating] = React.useState(0);
  const [comment, setComment] = React.useState("");
  const [submitted, setSubmitted] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  // Reset once per genuine pathname change (new visit)
  React.useEffect(() => {
    setDismissedForPath(null);
    setExpanded(false);
    setRating(0);
    setComment("");
    setSubmitted(false);
  }, [pathname]);

  // Do not show on /admin/feedback itself to avoid self-rating clutter
  if (!pathname || pathname.startsWith("/admin/feedback") || dismissedForPath === pathname) {
    return null;
  }

  const featureKey = getFeatureKey(pathname);

  async function submit() {
    if (!rating) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          featureArea: featureKey,
          rating,
          comment: comment.trim(),
          interactionEvent: "page_visit",
        }),
      });
      if (res.ok) {
        setSubmitted(true);
        window.setTimeout(() => setDismissedForPath(pathname), 1600);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-5 left-5 z-30 hidden sm:block md:left-[264px]">
      {submitted ? (
        <div className="flex items-center gap-2 rounded-full border border-ur-emerald/40 bg-ur-surface px-3.5 py-2 text-xs font-medium text-ur-emerald-text shadow-md">
          <CheckCircle2 className="h-3.5 w-3.5" /> Thanks for rating this page!
        </div>
      ) : !expanded ? (
        <div className="flex items-center gap-2 rounded-full border border-ur-border bg-ur-surface/95 px-3 py-1.5 text-[11px] shadow-md backdrop-blur-xs">
          <span className="font-medium text-ur-ink">Rate this page:</span>
          <div className="flex items-center gap-0.5" role="radiogroup" aria-label={`Rate ${featureKey}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                onClick={() => {
                  setRating(n);
                  setExpanded(true);
                }}
                className="p-0.5 transition-transform hover:scale-125"
              >
                <Star className={`h-3.5 w-3.5 ${n <= rating ? "fill-ur-amber text-ur-amber" : "text-ur-slate/50"}`} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setDismissedForPath(pathname)}
            aria-label="Dismiss page rating"
            className="ml-0.5 rounded p-0.5 text-ur-slate hover:text-ur-ink"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <div className="w-[260px] space-y-2 rounded-2xl border border-ur-border bg-ur-surface p-3 text-xs shadow-xl">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ur-ink">Rated {rating}/5 — optional note</span>
            <button
              type="button"
              onClick={() => setDismissedForPath(pathname)}
              aria-label="Skip rating"
              className="text-ur-slate hover:text-ur-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share a quick reason (optional, no private info)"
            className="w-full rounded-lg border border-ur-border bg-ur-canvas p-2 text-[11px]"
          />
          <div className="flex gap-1.5">
            <Button size="sm" className="h-7 px-2.5 text-[11px]" disabled={busy} onClick={() => void submit()}>
              {busy ? "Saving..." : "Submit"}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setDismissedForPath(pathname)}>
              Skip
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
