"use client";

import * as React from "react";

type Availability = "active" | "busy" | "out_of_office" | "offline";

const STATUS_META: Record<Availability, { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-ur-emerald" },
  busy: { label: "Busy", dot: "bg-ur-amber" },
  out_of_office: { label: "Working out of office", dot: "bg-sky-500" },
  offline: { label: "Appear offline", dot: "bg-ur-slate/60" },
};

export function AvailabilityStatusPicker({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = React.useState<Availability>("active");

  React.useEffect(() => {
    let active = true;
    fetch("/api/v1/presence")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.data?.availabilityStatus) {
          setStatus(json.data.availabilityStatus as Availability);
        }
      })
      .catch(() => null);

    // Lightweight heartbeat every 2 minutes so online presence stays accurate
    const ping = () => {
      void fetch("/api/v1/presence", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heartbeat: true }),
      }).catch(() => null);
    };
    const interval = window.setInterval(ping, 120_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  async function updateStatus(next: Availability) {
    setStatus(next);
    try {
      await fetch("/api/v1/presence", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityStatus: next }),
      });
    } catch {
      // Revert gracefully next load
    }
  }

  const meta = STATUS_META[status];

  if (compact) {
    return (
      <span
        role="img"
        aria-label={`Status: ${meta.label}`}
        title={meta.label}
        className={`h-2.5 w-2.5 rounded-full ${meta.dot} ring-2 ring-ur-surface`}
      />
    );
  }

  return (
    <label className="mt-1 flex items-center gap-1.5 text-[11px] text-ur-slate">
      <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`} aria-hidden="true" />
      <select
        aria-label="Set your availability status"
        value={status}
        onChange={(e) => void updateStatus(e.target.value as Availability)}
        className="w-full cursor-pointer truncate bg-transparent text-[11px] font-medium text-ur-ink focus:outline-none"
      >
        <option value="active" className="bg-ur-surface text-ur-ink">Active</option>
        <option value="busy" className="bg-ur-surface text-ur-ink">Busy</option>
        <option value="out_of_office" className="bg-ur-surface text-ur-ink">Working out of office</option>
        <option value="offline" className="bg-ur-surface text-ur-ink">Appear offline</option>
      </select>
    </label>
  );
}
