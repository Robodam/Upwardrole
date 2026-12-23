"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { UR_EASE } from "@/components/motion/motion-primitives";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "Will UpwardRole invent skills or achievements on my CV?",
    a: "Never. Every generated claim and job match must trace back to records in your Career Profile. When evidence is missing, UpwardRole flags it honestly and asks a follow-up question instead of fabricating details.",
  },
  {
    q: "Does an ATS score guarantee my CV will pass every employer system?",
    a: "No platform can guarantee that. UpwardRole separates formatting compatibility, keyword coverage, and requirement fit as transparent estimates to help you remove friction and communicate more clearly.",
  },
  {
    q: "Can I apply in another country without changing my main profile?",
    a: "Yes. Each application stores its own independent target region override across the UK, US, Canada, Australia, Ireland, Nigeria, Germany, France, and the Netherlands.",
  },
  {
    q: "Which export formats are supported?",
    a: "Every one of our 5 ATS-conscious templates exports as both selectable vector PDF and semantic OOXML DOCX generated from the same canonical document structure.",
  },
  {
    q: "How is my personal data protected?",
    a: "Your profile, uploaded CVs, applications, and interview sessions are protected by PostgreSQL Row Level Security and private storage buckets. You can export your data or permanently delete your account at any time.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <div className="mx-auto max-w-3xl divide-y divide-ur-border rounded-2xl border border-ur-border bg-ur-surface">
      {FAQS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-ur-canvas/60"
            >
              <span className="font-display text-sm font-semibold text-ur-ink sm:text-base">
                {item.q}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-ur-slate transition-transform duration-200",
                  isOpen && "rotate-180 text-ur-emerald-text"
                )}
                aria-hidden="true"
              />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: UR_EASE }}
                  className="overflow-hidden"
                >
                  <p className="px-6 pb-5 text-sm leading-relaxed text-ur-slate">
                    {item.a}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
