"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Pause,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar, UR_EASE } from "@/components/motion/motion-primitives";
import { GUIDED_TOUR_STEPS } from "@/lib/onboarding/tour-steps";

export interface OnboardingTourState {
  welcomeSeenAt: string | null;
  tourCompletedAt: string | null;
  tourDismissedAt: string | null;
  tourCurrentStep: number;
  tourPaused: boolean;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function WelcomeAndTour({
  initialState,
  userName,
  onFinishedOrDismissed,
}: {
  initialState: OnboardingTourState;
  userName?: string;
  onFinishedOrDismissed?: () => void;
}) {
  const [showWelcome, setShowWelcome] = React.useState(
    !initialState.welcomeSeenAt &&
      !initialState.tourCompletedAt &&
      !initialState.tourDismissedAt
  );
  const [tourOpen, setTourOpen] = React.useState(false);
  const [stepIndex, setStepIndex] = React.useState(
    Math.min(
      Math.max(0, initialState.tourCurrentStep || 0),
      GUIDED_TOUR_STEPS.length - 1
    )
  );
  const [targetRect, setTargetRect] = React.useState<HighlightRect | null>(null);
  const [paused, setPaused] = React.useState(initialState.tourPaused);

  // Listen for global "replay guided tour" events from Settings / Help Centre
  React.useEffect(() => {
    function handleReplay() {
      setStepIndex(0);
      setPaused(false);
      setShowWelcome(false);
      setTourOpen(true);
    }
    window.addEventListener("upwardrole:start-tour", handleReplay);
    return () => window.removeEventListener("upwardrole:start-tour", handleReplay);
  }, []);

  const persistTour = React.useCallback(
    async (patch: Record<string, unknown>) => {
      await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }).catch(() => null);
    },
    []
  );

  // Locate and measure actual UI element for spotlight highlight
  React.useEffect(() => {
    if (!tourOpen) {
      setTargetRect(null);
      return;
    }

    const step = GUIDED_TOUR_STEPS[stepIndex];
    if (!step) return;

    function measure() {
      const el = document.querySelector(step!.selector);
      if (!el) {
        setTargetRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: Math.max(4, rect.top - 4),
        left: Math.max(4, rect.left - 4),
        width: rect.width + 8,
        height: rect.height + 8,
      });
    }

    const el = document.querySelector(step.selector);
    if (el) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    measure();
    const timer = window.setTimeout(measure, 180);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [tourOpen, stepIndex]);

  // Keyboard navigation (Esc, Left, Right)
  React.useEffect(() => {
    if (!tourOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleSkipTour();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft" && stepIndex > 0) {
        const prev = stepIndex - 1;
        setStepIndex(prev);
        persistTour({ tourCurrentStep: prev });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function handleStartTour() {
    setShowWelcome(false);
    setStepIndex(paused ? stepIndex : 0);
    setPaused(false);
    setTourOpen(true);
    await persistTour({
      welcomeSeenAt: new Date().toISOString(),
      tourPaused: false,
    });
  }

  async function handleExploreOwn() {
    setShowWelcome(false);
    await persistTour({
      welcomeSeenAt: new Date().toISOString(),
      tourDismissedAt: new Date().toISOString(),
      tourPaused: false,
    });
    onFinishedOrDismissed?.();
  }

  async function handleSkipTour() {
    setTourOpen(false);
    await persistTour({
      welcomeSeenAt: new Date().toISOString(),
      tourDismissedAt: new Date().toISOString(),
      tourCurrentStep: stepIndex,
      tourPaused: false,
    });
    onFinishedOrDismissed?.();
  }

  async function handlePauseTour() {
    setTourOpen(false);
    setPaused(true);
    await persistTour({
      welcomeSeenAt: new Date().toISOString(),
      tourCurrentStep: stepIndex,
      tourPaused: true,
    });
  }

  async function handleNext() {
    if (stepIndex >= GUIDED_TOUR_STEPS.length - 1) {
      setTourOpen(false);
      setPaused(false);
      await persistTour({
        welcomeSeenAt: new Date().toISOString(),
        tourCompletedAt: new Date().toISOString(),
        tourCurrentStep: 0,
        tourPaused: false,
      });
      onFinishedOrDismissed?.();
      return;
    }
    const next = stepIndex + 1;
    setStepIndex(next);
    persistTour({ tourCurrentStep: next });
  }

  const currentStep = GUIDED_TOUR_STEPS[stepIndex]!;
  const pct = Math.round(((stepIndex + 1) / GUIDED_TOUR_STEPS.length) * 100);

  // Position contextual card cleanly beside spotlight on desktop, or centered on mobile/no-target
  const cardStyle: React.CSSProperties | undefined =
    targetRect && typeof window !== "undefined" && window.innerWidth >= 768
      ? targetRect.left > window.innerWidth / 2
        ? {
            position: "fixed",
            right: Math.min(window.innerWidth - targetRect.left + 16, window.innerWidth - 380),
            bottom: 24,
            width: 360,
          }
        : {
            position: "fixed",
            left: Math.min(targetRect.left + targetRect.width + 16, window.innerWidth - 390),
            top: Math.max(24, Math.min(targetRect.top, window.innerHeight - 340)),
            width: 360,
          }
      : undefined;

  return (
    <>
      {/* Optional Welcome Screen */}
      <AnimatePresence>
        {showWelcome && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Welcome to UpwardRole"
            className="fixed inset-0 z-[65] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.24, ease: UR_EASE }}
              className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-2xl"
            >
              <div className="ur-hero-forest-panel px-6 py-6 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-ur-lime">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Quick optional tour
                </span>
                <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">
                  Welcome to UpwardRole{userName ? `, ${userName}` : ""}!
                </h2>
              </div>
              <div className="space-y-4 p-6">
                <p className="text-sm leading-relaxed text-ur-slate">
                  Your next career opportunity starts here. UpwardRole brings your career
                  profile, CV creation, job matching, interview preparation, and career
                  development tools together in one place.
                </p>
                <p className="text-sm leading-relaxed text-ur-slate">
                  Let&apos;s take a quick tour so you can make the most of your experience. You
                  can skip anytime or replay it later from Settings.
                </p>
                <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                  <Button className="flex-1" onClick={handleStartTour}>
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    Take a Guided Tour
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={handleExploreOwn}>
                    Explore on My Own
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Resume paused tour chip */}
      {paused && !tourOpen && !showWelcome && (
        <div className="fixed bottom-5 left-5 z-40">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setPaused(false);
              setTourOpen(true);
            }}
            className="rounded-full border-ur-emerald/45 bg-ur-surface shadow-lg"
          >
            <Compass className="h-3.5 w-3.5 text-ur-emerald-text" aria-hidden="true" />
            Resume tour ({stepIndex + 1}/{GUIDED_TOUR_STEPS.length})
          </Button>
        </div>
      )}

      {/* Interactive 10-Step Spotlight Walkthrough */}
      <AnimatePresence>
        {tourOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Guided tour step ${stepIndex + 1}: ${currentStep.title}`}
            className="fixed inset-0 z-[75]"
          >
            {/* Subtle dimmed backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50"
              onClick={handlePauseTour}
            />

            {/* Highlight ring around real UI target */}
            {targetRect && (
              <motion.div
                layout
                transition={{ type: "spring", stiffness: 320, damping: 30 }}
                style={{
                  position: "fixed",
                  top: targetRect.top,
                  left: targetRect.left,
                  width: targetRect.width,
                  height: targetRect.height,
                }}
                className="pointer-events-none z-[76] rounded-xl ring-2 ring-ur-lime shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
              />
            )}

            {/* Explanation Card */}
            <motion.div
              key={currentStep.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: UR_EASE }}
              style={cardStyle}
              className={
                cardStyle
                  ? "z-[77] rounded-2xl border border-ur-border bg-ur-surface p-5 shadow-2xl"
                  : "fixed inset-x-4 bottom-6 z-[77] mx-auto max-w-md rounded-2xl border border-ur-border bg-ur-surface p-5 shadow-2xl"
              }
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-ur-emerald-text uppercase">
                  Step {stepIndex + 1} of {GUIDED_TOUR_STEPS.length}
                </p>
                <button
                  type="button"
                  onClick={handleSkipTour}
                  aria-label="Skip guided tour"
                  className="rounded-lg p-1 text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2">
                <ProgressBar value={pct} />
              </div>

              <h3 className="mt-3.5 font-display text-base font-bold text-ur-ink">
                {currentStep.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ur-slate">
                {currentStep.description}
              </p>

              <ul className="mt-3 space-y-1.5 text-xs text-ur-ink">
                {currentStep.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ur-emerald" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-ur-border pt-3">
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handlePauseTour}
                    title="Pause and resume later"
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </Button>
                  <Button size="sm" variant="ghost" onClick={handleSkipTour}>
                    Skip
                  </Button>
                </div>
                <div className="flex items-center gap-1.5">
                  {stepIndex > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const prev = stepIndex - 1;
                        setStepIndex(prev);
                        persistTour({ tourCurrentStep: prev });
                      }}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Back
                    </Button>
                  )}
                  <Button size="sm" onClick={handleNext}>
                    {stepIndex === GUIDED_TOUR_STEPS.length - 1 ? "Finish Tour" : "Next"}
                    {stepIndex < GUIDED_TOUR_STEPS.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
