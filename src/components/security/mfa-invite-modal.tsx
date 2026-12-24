"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UR_EASE } from "@/components/motion/motion-primitives";

export function MfaInviteModal({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const [learnMore, setLearnMore] = React.useState(false);

  async function handleMaybeLater() {
    onDismiss();
    await fetch("/api/v1/security/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss_invite" }),
    }).catch(() => null);
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Optional Multi-Factor Authentication setup"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={handleMaybeLater}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: UR_EASE }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-ur-border bg-ur-surface p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={handleMaybeLater}
              aria-label="Dismiss security invitation"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>

            <h2 className="font-display text-xl font-bold text-ur-ink">
              Secure your UpwardRole account
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ur-slate">
              Add an extra layer of protection by enabling Multi-Factor Authentication. Choose
              your preferred verification method and keep your career information safe.
            </p>

            <button
              type="button"
              onClick={() => setLearnMore((v) => !v)}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-ur-emerald-text hover:underline"
            >
              Learn more
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${learnMore ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {learnMore && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs leading-relaxed text-ur-slate">
                    MFA is completely optional. You can choose an{" "}
                    <strong className="text-ur-ink">Authenticator App</strong> (recommended for
                    strongest security) or <strong className="text-ur-ink">Email codes</strong>,
                    plus backup recovery codes. You can enable or disable it anytime under{" "}
                    <strong className="text-ur-ink">Settings → Security</strong>.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Button asChild className="flex-1" onClick={handleMaybeLater}>
                <Link href="/settings/security">Set Up MFA</Link>
              </Button>
              <Button variant="outline" className="flex-1" onClick={handleMaybeLater}>
                Maybe Later
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
