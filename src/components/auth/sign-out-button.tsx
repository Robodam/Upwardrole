"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      // Broadcast logout across open tabs immediately
      try {
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const ch = new BroadcastChannel("upwardrole-session-sync");
          ch.postMessage({ type: "logout", reason: "signed_out" });
          ch.close();
        }
        window.localStorage.setItem(
          "upwardrole-logout-event",
          JSON.stringify({ reason: "signed_out", at: Date.now() })
        );
      } catch {
        // Ignore broadcast errors
      }

      await fetch("/api/v1/auth/logout", { method: "POST" });
      router.replace("/login?reason=signed_out");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      title="Sign out"
      aria-label="Sign out"
      className="rounded-lg p-1.5 text-ur-slate transition-colors hover:bg-ur-surface-muted hover:text-ur-ink disabled:opacity-50"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
