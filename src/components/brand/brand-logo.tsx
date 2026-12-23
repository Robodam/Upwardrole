import * as React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-ur-forest text-white shadow-xs"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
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
      </span>
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight text-ur-ink">
          upward<span className="text-ur-emerald-text">role</span>
        </span>
      )}
    </span>
  );
}
