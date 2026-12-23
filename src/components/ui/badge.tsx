import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        neutral: "border-ur-border bg-ur-surface-muted text-ur-ink",
        forest: "border-ur-forest/25 bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]",
        emerald: "border-ur-emerald/30 bg-[var(--ur-emerald-bg)] text-ur-emerald-text",
        amber: "border-ur-amber/35 bg-ur-amber-bg text-[var(--ur-amber-text)]",
        rose: "border-ur-rose/35 bg-ur-rose-bg text-[var(--ur-rose-text)]",
        lime: "border-[var(--ur-lime-border)] bg-[var(--ur-lime-bg)] text-[var(--ur-lime-fg)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
