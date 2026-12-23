"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type OAuthProvider = "google" | "linkedin_oidc" | "github";

const PROVIDERS: Array<{
  id: OAuthProvider;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    id: "google",
    label: "Google",
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
    ),
  },
  {
    id: "linkedin_oidc",
    label: "LinkedIn",
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path
          fill="#0A66C2"
          d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
        />
      </svg>
    ),
  },
  {
    id: "github",
    label: "GitHub",
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-ur-ink" aria-hidden="true">
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      </svg>
    ),
  },
];

export function OAuthButtons({
  nextPath = "/overview",
  mode = "signin",
  onError,
}: {
  nextPath?: string;
  mode?: "signin" | "signup";
  onError?: (msg: string | null) => void;
}) {
  const [busyProvider, setBusyProvider] = React.useState<OAuthProvider | null>(null);

  async function handleOAuth(provider: OAuthProvider) {
    onError?.(null);
    setBusyProvider(provider);
    const label = PROVIDERS.find((p) => p.id === provider)?.label ?? provider;

    try {
      // Pre-check whether the provider is enabled so users never hit Supabase's raw JSON 400 page.
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (supabaseUrl && anonKey) {
        const settingsRes = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/auth/v1/settings`, {
          headers: { apikey: anonKey },
        }).catch(() => null);
        if (settingsRes?.ok) {
          const settings = (await settingsRes.json().catch(() => null)) as {
            external?: Record<string, boolean>;
          } | null;
          if (settings?.external && settings.external[provider] === false) {
            onError?.(
              `${label} sign-in is not enabled in your Supabase project yet. Enable it in Supabase Dashboard → Authentication → Providers, or sign in with email for now.`
            );
            setBusyProvider(null);
            return;
          }
        }
      }

      const supabase = createClient();
      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/overview";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          queryParams:
            provider === "google"
              ? { access_type: "offline", prompt: "consent" }
              : undefined,
        },
      });

      if (error) {
        onError?.(
          `${label} sign-in failed: ${error.message}. Ensure it is enabled in Supabase Auth → Providers.`
        );
        setBusyProvider(null);
      }
    } catch {
      onError?.("Could not connect to the sign-in provider. Please try again.");
      setBusyProvider(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2.5">
        {PROVIDERS.map((p) => {
          const isLoading = busyProvider === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleOAuth(p.id)}
              disabled={busyProvider !== null}
              aria-label={`${mode === "signup" ? "Sign up" : "Continue"} with ${p.label}`}
              className="group flex h-11 items-center justify-center gap-2 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-xs font-medium text-ur-ink shadow-[0_1px_2px_rgba(23,37,31,0.03)] transition-all duration-150 hover:border-ur-forest/30 hover:bg-ur-canvas hover:shadow-[0_3px_10px_rgba(23,76,60,0.07)] disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-ur-forest" aria-hidden="true" />
              ) : (
                p.icon
              )}
              <span className="truncate">{p.label}</span>
            </button>
          );
        })}
      </div>

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-ur-border" />
        <span className="px-3 text-[11px] font-medium tracking-wide text-ur-slate uppercase">
          or with email
        </span>
        <div className="flex-1 border-t border-ur-border" />
      </div>
    </div>
  );
}
