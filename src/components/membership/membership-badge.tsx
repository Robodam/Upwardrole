import { Star } from "lucide-react";
import type { PlanTier } from "@/types/domain";
import { cn } from "@/lib/utils";

export function MembershipBadge({
  tier,
  className,
}: {
  tier: PlanTier;
  className?: string;
}) {
  if (tier === "premium") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-ur-lime/60 bg-ur-forest px-2 py-0.5 text-[10px] font-bold tracking-wide text-ur-lime uppercase",
          className
        )}
        title="UpwardRole Premium member"
      >
        <span className="inline-flex" aria-hidden="true">
          <Star className="h-2.5 w-2.5 fill-ur-lime text-ur-lime" />
          <Star className="h-2.5 w-2.5 fill-ur-lime text-ur-lime" />
          <Star className="h-2.5 w-2.5 fill-ur-lime text-ur-lime" />
        </span>
        Premium
      </span>
    );
  }

  if (tier === "pro") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-ur-emerald/40 bg-[var(--ur-emerald-bg)] px-2 py-0.5 text-[10px] font-bold tracking-wide text-ur-emerald-text uppercase",
          className
        )}
        title="UpwardRole Pro member"
      >
        <span className="inline-flex" aria-hidden="true">
          <Star className="h-2.5 w-2.5 fill-ur-emerald text-ur-emerald" />
          <Star className="h-2.5 w-2.5 fill-ur-emerald text-ur-emerald" />
        </span>
        Pro
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-ur-border bg-ur-surface-muted px-2 py-0.5 text-[10px] font-semibold tracking-wide text-ur-slate uppercase",
        className
      )}
      title="UpwardRole Free member"
    >
      <Star className="h-2.5 w-2.5 text-ur-slate" aria-hidden="true" />
      Free
    </span>
  );
}
