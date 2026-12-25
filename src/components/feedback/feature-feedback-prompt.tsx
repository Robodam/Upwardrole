"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days per feature

/**
 * Small, non-blocking 1–5 star contextual feedback prompt with frequency capping.
 */
export function FeatureFeedbackPrompt({
  featureArea,
  interactionEvent,
  label,
}: {
  featureArea: string;
  interactionEvent?: string;
  label?: string;
}) {
  const [visible, setVisible] = React.useState(false);
  const [rating, setRating] = React.useState<number>(0);
  const [hover, setHover] = React.useState<number>(0);
  const [comment, setComment] = React.useState("");
  const [submitted, setSubmitted] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const storageKey = `upwardrole-feedback-${featureArea}`;

  React.useEffect(() => {
    try {
      const last = Number(window.localStorage.getItem(storageKey) || "0");
      if (!last || Date.now() - last > COOLDOWN_MS) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, [storageKey]);

  function dismiss() {
    try {
      window.localStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Ignore
    }
    setVisible(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating && comment.trim().length < 3) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          featureArea,
          rating: rating || undefined,
          comment: comment.trim(),
          interactionEvent,
        }),
      });
      if (res.ok) {
        setSubmitted(true);
        try {
          window.localStorage.setItem(storageKey, String(Date.now()));
        } catch {
          // Ignore
        }
        window.setTimeout(() => setVisible(false), 2000);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Feature feedback prompt"
      className="rounded-2xl border border-ur-border bg-ur-surface p-4 shadow-xs"
    >
      {submitted ? (
        <p className="flex items-center gap-2 text-xs font-medium text-ur-emerald-text">
          <CheckCircle2 className="h-4 w-4" />
          Thank you for rating {label ?? featureArea.replace(/_/g, " ")}!
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-sm font-semibold text-ur-ink">
                How was your experience?
              </p>
              <p className="text-[11px] text-ur-slate">
                Rate {label ?? featureArea.replace(/_/g, " ")} (1 = very poor, 5 = excellent).{" "}
                <Link href="/privacy" className="underline">
                  Privacy notice
                </Link>
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss feedback prompt"
              className="rounded p-1 text-ur-slate hover:text-ur-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                onMouseEnter={() => setHover(n)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(n)}
                className="rounded p-1 transition-transform hover:scale-110"
              >
                <Star
                  className={`h-5 w-5 ${
                    n <= (hover || rating)
                      ? "fill-ur-amber text-ur-amber"
                      : "text-ur-slate/45"
                  }`}
                />
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Optional reason or suggestion..."
            className="w-full rounded-lg border border-ur-border bg-ur-canvas px-3 py-2 text-xs text-ur-ink"
          />

          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" disabled={busy || (!rating && comment.trim().length < 3)}>
              {busy ? "Sending..." : "Submit feedback"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={dismiss}>
              Skip
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
