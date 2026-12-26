import * as React from "react";

/**
 * Branded post-registration / post-sign-in / workspace loading screen.
 * Lightweight, zero artificial delay, accessible status announcement,
 * and respects prefers-reduced-motion.
 */
export default function AppLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Preparing your UpwardRole workspace"
      className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-6 text-center"
    >
      <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#174C3C] to-[#2F8F6B] shadow-[0_14px_34px_rgba(23,76,60,0.28)]">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-2xl ring-2 ring-[#C7E7A5]/45 motion-safe:animate-ping"
          style={{ animationDuration: "2s" }}
        />
        <svg
          width="30"
          height="30"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M4.5 18.5C7 18.5 8.5 14 11.5 12C14.5 10 15.5 7 18.5 5.5"
            stroke="#C7E7A5"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M14 5.5H19V10.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="space-y-1.5">
        <p className="font-display text-lg font-bold tracking-tight text-ur-ink">
          Preparing your workspace
        </p>
        <p className="text-xs text-ur-slate">
          Loading your profile, preferences, and career tools...
        </p>
      </div>

      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-ur-border">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#174C3C] via-[#2F8F6B] to-[#C7E7A5] motion-safe:animate-pulse" />
      </div>
    </div>
  );
}
