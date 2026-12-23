"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, Globe2, ShieldCheck, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { UR_EASE } from "@/components/motion/motion-primitives";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen bg-ur-canvas lg:grid-cols-12">
      {/* Floating theme toggle */}
      <div className="fixed top-4 right-4 z-30">
        <ThemeToggle />
      </div>

      {/* Branded forest showcase panel */}
      <aside className="ur-hero-forest-panel relative hidden overflow-hidden p-12 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <svg
          aria-hidden="true"
          viewBox="0 0 420 560"
          fill="none"
          className="pointer-events-none absolute -right-16 -bottom-16 h-[520px] w-[420px] opacity-25"
        >
          <path
            d="M20 520C110 470 140 360 220 300C300 240 315 130 400 40"
            stroke="#C7E7A5"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M65 550C155 500 185 390 265 330C345 270 360 160 445 70"
            stroke="#2F8F6B"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M352 40H402V90"
            stroke="#C7E7A5"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="UpwardRole home">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-white/15 ring-1 ring-white/25 backdrop-blur"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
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
            </span>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              upward<span className="text-ur-lime">role</span>
            </span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: UR_EASE }}
          className="relative z-10 space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-ur-lime ring-1 ring-white/15">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Built for honest career momentum
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">
            Build your next move. Make your potential visible.
          </h2>
          <ul className="space-y-3.5 text-sm text-white/85">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ur-lime" aria-hidden="true" />
              <span>One reusable Career Profile that keeps confirmed facts separate from AI suggestions.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-ur-lime" aria-hidden="true" />
              <span>Tailor CVs and resumes across 9 regions without rewriting your source history.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ur-lime" aria-hidden="true" />
              <span>Evidence-linked job matching, TrustCheck review, PDF &amp; DOCX export, and mock interviews.</span>
            </li>
          </ul>
        </motion.div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-5 text-xs text-white/65">
          <span>Private by default · Row-Level Security</span>
          <span>UK &amp; Global</span>
        </div>
      </aside>

      {/* Auth form column */}
      <div className="flex flex-col items-center justify-center px-5 py-12 sm:px-8 lg:col-span-7">
        <div className="mb-7 lg:hidden">
          <Link href="/" aria-label="UpwardRole home">
            <BrandLogo />
          </Link>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: UR_EASE }}
          className="w-full max-w-[440px]"
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}
