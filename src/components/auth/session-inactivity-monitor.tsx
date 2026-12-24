"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UR_EASE } from "@/components/motion/motion-primitives";

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
const WARNING_THRESHOLD_MS = 9 * 60 * 1000; // 9 minutes (shows 60s countdown)
const PING_THROTTLE_MS = 60 * 1000; // Ping server at most once per minute while active
const CHANNEL_NAME = "upwardrole-session-sync";
const STORAGE_ACTIVITY_KEY = "upwardrole-last-activity-ms";
const STORAGE_LOGOUT_KEY = "upwardrole-logout-event";

type SyncMessage =
  | { type: "activity"; timestamp: number }
  | { type: "logout"; reason: "session_expired" | "signed_out" };

export function SessionInactivityMonitor() {
  const router = useRouter();
  const pathname = usePathname();

  const [warningOpen, setWarningOpen] = React.useState(false);
  const [secondsLeft, setSecondsLeft] = React.useState(60);
  const [busyAction, setBusyAction] = React.useState<"continue" | "logout" | null>(
    null
  );

  const lastActivityRef = React.useRef<number>(Date.now());
  const lastPingRef = React.useRef<number>(Date.now());
  const loggingOutRef = React.useRef<boolean>(false);
  const warningOpenRef = React.useRef<boolean>(false);
  const channelRef = React.useRef<BroadcastChannel | null>(null);

  React.useEffect(() => {
    warningOpenRef.current = warningOpen;
  }, [warningOpen]);

  const broadcast = React.useCallback((msg: SyncMessage) => {
    try {
      channelRef.current?.postMessage(msg);
    } catch {
      // BroadcastChannel unavailable in older browsers
    }
    try {
      if (msg.type === "activity") {
        window.localStorage.setItem(STORAGE_ACTIVITY_KEY, String(msg.timestamp));
      } else {
        window.localStorage.setItem(
          STORAGE_LOGOUT_KEY,
          JSON.stringify({ reason: msg.reason, at: Date.now() })
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const performLogout = React.useCallback(
    async (reason: "session_expired" | "signed_out", notifyPeers = true) => {
      if (loggingOutRef.current) return;
      loggingOutRef.current = true;
      setWarningOpen(false);

      if (notifyPeers) {
        broadcast({ type: "logout", reason });
      }

      try {
        await fetch("/api/v1/auth/logout", { method: "POST" });
      } catch {
        // Proceed with redirect even if network blips
      }

      router.replace(`/login?reason=${reason}`);
      router.refresh();
    },
    [broadcast, router]
  );

  const pingServer = React.useCallback(async (): Promise<boolean> => {
    lastPingRef.current = Date.now();
    try {
      const res = await fetch("/api/v1/auth/session/ping", { method: "POST" });
      if (res.status === 401 || res.status === 403) {
        await performLogout("session_expired", true);
        return false;
      }
      return res.ok;
    } catch {
      // Do not forcibly log out on transient offline hiccup; server remains authoritative
      return true;
    }
  }, [performLogout]);

  const recordActivity = React.useCallback(
    (forcePing = false) => {
      if (loggingOutRef.current || warningOpenRef.current) return;
      const now = Date.now();
      lastActivityRef.current = now;

      if (forcePing || now - lastPingRef.current >= PING_THROTTLE_MS) {
        broadcast({ type: "activity", timestamp: now });
        void pingServer();
      }
    },
    [broadcast, pingServer]
  );

  const handleContinueWorking = React.useCallback(async () => {
    setBusyAction("continue");
    const ok = await pingServer();
    setBusyAction(null);
    if (!ok) return;

    const now = Date.now();
    lastActivityRef.current = now;
    setWarningOpen(false);
    setSecondsLeft(60);
    broadcast({ type: "activity", timestamp: now });
  }, [broadcast, pingServer]);

  const handleManualLogout = React.useCallback(async () => {
    setBusyAction("logout");
    await performLogout("signed_out", true);
  }, [performLogout]);

  // Cross-tab synchronisation (BroadcastChannel + localStorage fallback)
  React.useEffect(() => {
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event: MessageEvent<SyncMessage>) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === "activity") {
          lastActivityRef.current = Math.max(lastActivityRef.current, msg.timestamp);
          if (warningOpenRef.current) {
            setWarningOpen(false);
            setSecondsLeft(60);
          }
        } else if (msg.type === "logout") {
          void performLogout(msg.reason, false);
        }
      };
    }

    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_ACTIVITY_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts)) {
          lastActivityRef.current = Math.max(lastActivityRef.current, ts);
          if (warningOpenRef.current) {
            setWarningOpen(false);
            setSecondsLeft(60);
          }
        }
      } else if (e.key === STORAGE_LOGOUT_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as {
            reason?: "session_expired" | "signed_out";
          };
          void performLogout(parsed.reason ?? "signed_out", false);
        } catch {
          void performLogout("signed_out", false);
        }
      }
    }

    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [performLogout]);

  // Track meaningful user activity (throttled server pings)
  React.useEffect(() => {
    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "touchstart",
      "click",
      "scroll",
    ];

    const onActivity = () => recordActivity(false);
    events.forEach((evt) =>
      window.addEventListener(evt, onActivity, { passive: true })
    );
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, onActivity));
    };
  }, [recordActivity]);

  // Navigation between authenticated routes counts as meaningful activity
  React.useEffect(() => {
    recordActivity(false);
  }, [pathname, recordActivity]);

  // Check inactivity elapsed time every second (shows modal at 9 min, logs out at 10 min)
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (loggingOutRef.current) return;
      const elapsed = Date.now() - lastActivityRef.current;

      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        void performLogout("session_expired", true);
        return;
      }

      if (elapsed >= WARNING_THRESHOLD_MS) {
        const remaining = Math.max(
          0,
          Math.ceil((INACTIVITY_TIMEOUT_MS - elapsed) / 1000)
        );
        setSecondsLeft(remaining);
        if (!warningOpenRef.current) {
          setWarningOpen(true);
        }
      } else if (warningOpenRef.current) {
        setWarningOpen(false);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [performLogout]);

  // Prevent accidental dismissal via Escape key while the warning modal is open
  React.useEffect(() => {
    if (!warningOpen) return;
    function blockEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("keydown", blockEsc, true);
    return () => window.removeEventListener("keydown", blockEsc, true);
  }, [warningOpen]);

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / 60) * 100));

  return (
    <AnimatePresence>
      {warningOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-timeout-title"
          aria-describedby="session-timeout-desc"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
        >
          {/* Non-dismissible backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: UR_EASE }}
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-ur-border bg-ur-amber-bg px-6 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ur-amber/20 text-[var(--ur-amber-text)]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="session-timeout-title"
                  className="font-display text-lg font-bold text-ur-ink"
                >
                  Are you still there?
                </h2>
                <p className="text-xs font-medium text-[var(--ur-amber-text)]">
                  Automatic sign-out in{" "}
                  <span className="font-mono font-bold tabular-nums">
                    {secondsLeft}s
                  </span>
                </p>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <p
                id="session-timeout-desc"
                className="text-sm leading-relaxed text-ur-slate"
              >
                Your session is about to expire due to inactivity. Would you like to
                continue working on UpwardRole?
              </p>

              {/* Countdown progress bar */}
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-ur-surface-muted"
                role="progressbar"
                aria-valuenow={secondsLeft}
                aria-valuemin={0}
                aria-valuemax={60}
                aria-label="Seconds remaining before automatic logout"
              >
                <div
                  className="h-full rounded-full bg-ur-amber transition-[width] duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                <Button
                  autoFocus
                  className="flex-1"
                  disabled={busyAction !== null}
                  onClick={handleContinueWorking}
                >
                  {busyAction === "continue" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  Continue Working
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={busyAction !== null}
                  onClick={handleManualLogout}
                >
                  {busyAction === "logout" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  Log Out
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
