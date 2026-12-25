"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Cookie, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UR_EASE } from "@/components/motion/motion-primitives";

const STORAGE_KEY = "upwardrole-cookie-consent-v1";

interface ConsentState {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  updatedAt: string;
}

export function CookieConsentBanner() {
  const [visible, setVisible] = React.useState(false);
  const [showPrefs, setShowPrefs] = React.useState(false);
  const [analytics, setAnalytics] = React.useState(false);
  const [advertising, setAdvertising] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }

    function openPrefs() {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as ConsentState;
          setAnalytics(Boolean(parsed.analytics));
          setAdvertising(Boolean(parsed.advertising));
        }
      } catch {
        // Ignore
      }
      setShowPrefs(true);
      setVisible(true);
    }

    window.addEventListener("upwardrole:cookie-preferences", openPrefs);
    return () => window.removeEventListener("upwardrole:cookie-preferences", openPrefs);
  }, []);

  async function saveConsent(nextAnalytics: boolean, nextAdvertising: boolean) {
    const state: ConsentState = {
      essential: true,
      analytics: nextAnalytics,
      advertising: nextAdvertising,
      updatedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore
    }
    setVisible(false);
    setShowPrefs(false);

    await fetch("/api/v1/privacy/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        analytics: nextAnalytics,
        advertising: nextAdvertising,
      }),
    }).catch(() => null);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="region"
          aria-label="Cookie consent"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.22, ease: UR_EASE }}
          className="fixed inset-x-4 bottom-4 z-[80] mx-auto max-w-3xl rounded-2xl border border-ur-border bg-ur-surface p-5 shadow-2xl"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <p className="flex items-center gap-2 font-display text-sm font-bold text-ur-ink">
                <Cookie className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
                Your cookie &amp; privacy choices
              </p>
              <p className="text-xs leading-relaxed text-ur-slate">
                We use essential cookies to keep you signed in securely. Optional analytics and
                advertising cookies are off until you consent. Read our{" "}
                <Link href="/legal" className="font-medium text-ur-forest underline underline-offset-4">
                  Cookie &amp; Privacy Policies
                </Link>
                .
              </p>
            </div>
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowPrefs((v) => !v)}
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                Manage
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => saveConsent(false, false)}
              >
                Reject optional
              </Button>
              <Button size="sm" onClick={() => saveConsent(true, true)}>
                Accept all
              </Button>
            </div>
          </div>

          {showPrefs && (
            <div className="mt-4 space-y-2.5 border-t border-ur-border pt-4 text-xs">
              <label className="flex items-center justify-between gap-2 text-ur-ink">
                <span>
                  <strong>Essential cookies</strong> — Authentication, MFA &amp; session security
                </span>
                <input type="checkbox" checked disabled className="h-4 w-4 accent-ur-forest" />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 text-ur-ink">
                <span>
                  <strong>Analytics cookies</strong> — Anonymous usage insights to improve UpwardRole
                </span>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="h-4 w-4 accent-ur-forest"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 text-ur-ink">
                <span>
                  <strong>Advertising cookies</strong> — Relevant sponsored opportunities measurement
                </span>
                <input
                  type="checkbox"
                  checked={advertising}
                  onChange={(e) => setAdvertising(e.target.checked)}
                  className="h-4 w-4 accent-ur-forest"
                />
              </label>
              <div className="pt-1">
                <Button size="sm" onClick={() => saveConsent(analytics, advertising)}>
                  Save preferences
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
