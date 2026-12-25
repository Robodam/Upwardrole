"use client";

import { Globe } from "lucide-react";
import { useLanguage } from "@/components/i18n/language-provider";
import { SUPPORTED_LANGUAGES, type AppLanguage } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage();

  return (
    <label
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-2 text-xs text-ur-slate transition-colors hover:border-ur-emerald/45 hover:text-ur-ink",
        className
      )}
      title="Change application language"
    >
      <Globe className="h-3.5 w-3.5 shrink-0 text-ur-emerald-text" aria-hidden="true" />
      <select
        aria-label="Select language"
        value={language}
        onChange={(e) => setLanguage(e.target.value as AppLanguage)}
        className="cursor-pointer bg-transparent text-xs font-medium text-ur-ink focus:outline-none"
      >
        {SUPPORTED_LANGUAGES.map((opt) => (
          <option
            key={opt.code}
            value={opt.code}
            className="bg-ur-surface text-ur-ink"
          >
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
