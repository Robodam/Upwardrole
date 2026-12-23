"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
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
