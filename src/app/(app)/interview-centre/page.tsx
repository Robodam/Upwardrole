"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareText,
  Upload,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressBar } from "@/components/motion/motion-primitives";
import { parseContactFile, type ParsedContact } from "@/lib/interviews/contact-parser";

interface RoomRow {
  id: string;
  title: string;
  format: string;
  scheduled_at: string;
  duration_minutes: number;
  max_participants: number;
  status: string;
  save_session_opt_in: boolean;
  interview_participants?: Array<{ id: string; partner_name: string | null; rsvp_status: string }>;
}

interface Allowance {
  tier: string;
  maxDurationMinutes: number;
  monthlyMinutesLimit: number;
  monthlyMinutesUsed: number;
  monthlyMinutesRemaining: number;
  maxParticipants: number;
}

const PRESET_DURATIONS = [5, 10, 15, 20, 30, 45, 60, 90, 120];

export default function InterviewCentrePage() {
  const [rooms, setRooms] = React.useState<RoomRow[]>([]);
  const [allowance, setAllowance] = React.useState<Allowance | null>(null);
  const [videoManagedReady, setVideoManagedReady] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  // Scheduler form
  const [title, setTitle] = React.useState("");
  const [format, setFormat] = React.useState<"ai_mock" | "one_to_one" | "group">("one_to_one");
  const [durationMinutes, setDurationMinutes] = React.useState(10);
  const [customDuration, setCustomDuration] = React.useState("");
  const [scheduledAt, setScheduledAt] = React.useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [maxParticipants, setMaxParticipants] = React.useState(2);
  const [jobTitle, setJobTitle] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [saveSessionOptIn, setSaveSessionOptIn] = React.useState(false);
  const [recordingEnabled, setRecordingEnabled] = React.useState(false);

  // Partner invite state
  const [inviteRoomId, setInviteRoomId] = React.useState<string | null>(null);
  const [manualName, setManualName] = React.useState("");
  const [manualEmail, setManualEmail] = React.useState("");
  const [parsedContacts, setParsedContacts] = React.useState<ParsedContact[]>([]);
  const [contactConsent, setContactConsent] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/interview-centre/rooms");
      if (res.ok) {
        const json = await res.json();
        setRooms(json.data.rooms ?? []);
        setAllowance(json.data.allowance ?? null);
        setVideoManagedReady(Boolean(json.data.videoManagedReady));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const finalDuration = customDuration ? Number(customDuration) : durationMinutes;
    try {
      const res = await fetch("/api/v1/interview-centre/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          format,
          durationMinutes: finalDuration,
          maxParticipants: format === "group" ? maxParticipants : 2,
          scheduledAt: new Date(scheduledAt).toISOString(),
          jobTitle,
          instructions,
          saveSessionOptIn,
          recordingEnabled,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not schedule interview.");
      setTitle("");
      setJobTitle("");
      setInstructions("");
      setInviteRoomId(json.data.room.id);
      setNotice("Interview session scheduled! You can now invite your interview partner below.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule session.");
    } finally {
      setBusy(false);
    }
  }

  async function handleContactUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const contacts = parseContactFile(file.name, text);
    setParsedContacts((prev) => [...prev, ...contacts].slice(0, 20));
    e.target.value = "";
  }

  async function handleSendInvites(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteRoomId) return;
    const allContacts = [
      ...parsedContacts,
      ...(manualName.trim() && manualEmail.trim()
        ? [{ name: manualName.trim(), email: manualEmail.trim() }]
        : []),
    ];
    if (allContacts.length === 0) {
      setError("Add at least one partner manually or upload a CSV / vCard file.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/interview-centre/rooms/${inviteRoomId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contacts: allContacts,
          consentConfirmed: contactConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not send invitations.");
      setNotice(
        `Sent ${json.data.invitedCount} invitation(s) (${json.data.emailsSent} email(s) delivered via Resend).`
      );
      setManualName("");
      setManualEmail("");
      setParsedContacts([]);
      setInviteRoomId(null);
      setContactConsent(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invitation failed.");
    } finally {
      setBusy(false);
    }
  }

  const usedPct = allowance
    ? Math.min(
        100,
        Math.round((allowance.monthlyMinutesUsed / Math.max(1, allowance.monthlyMinutesLimit)) * 100)
      )
    : 0;

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Interview Centre"
        title="AI Mock, 1:1 & Group Video Interviews"
        description="Practise solo with AI STAR coaching or schedule live mock interviews with personal contacts and UpwardRole members."
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-ur-rose-bg p-3.5 text-sm text-[var(--ur-rose-text)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3.5 text-sm text-ur-emerald-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Allowance & Quick AI Launcher */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">Your interview allowance</CardTitle>
              <Badge variant="emerald" className="uppercase">
                {allowance?.tier ?? "free"} plan
              </Badge>
            </div>
            <CardDescription>
              Max {allowance?.maxDurationMinutes ?? 10} min per session · Up to{" "}
              {allowance?.maxParticipants ?? 2} participants · Enforced server-side.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-xs font-medium text-ur-ink">
              <span>Monthly minutes used</span>
              <span>
                {allowance?.monthlyMinutesUsed ?? 0} / {allowance?.monthlyMinutesLimit ?? 30} min (
                {allowance?.monthlyMinutesRemaining ?? 30} left)
              </span>
            </div>
            <ProgressBar value={usedPct} />
            {allowance?.tier === "free" && (
              <p className="text-[11px] text-ur-slate">
                Free accounts include up to 10 minutes per mock interview.{" "}
                <Link href="/settings/billing" className="font-semibold text-ur-forest underline">
                  Upgrade for 60–120 min sessions
                </Link>
                .
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-ur-emerald/35">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquareText className="h-4 w-4 text-ur-emerald-text" />
              Instant AI Mock Interview
            </CardTitle>
            <CardDescription>
              Launch text-based STAR practice with instant structured feedback.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/interview-coach">Open AI Interview Coach</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {!videoManagedReady && (
        <div className="rounded-xl border border-ur-amber/35 bg-ur-amber-bg p-3.5 text-xs text-[var(--ur-amber-text)]">
          <strong>Managed video provider notice:</strong> Scheduling, invitations, waiting rooms,
          recording consent, and pre-interview chat are fully live. Add <code>DAILY_API_KEY</code> to
          connect managed cloud WebRTC video streams for large group calls.
        </div>
      )}

      {/* Schedule a Video Interview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Video className="h-5 w-5 text-ur-emerald-text" />
            Schedule a video mock interview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateRoom} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Session title (e.g. SOC Analyst Mock Interview)"
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              />
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Target job role (optional)"
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              />
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as "ai_mock" | "one_to_one" | "group")}
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                <option value="one_to_one">One-to-one mock interview</option>
                <option value="group">Group mock interview</option>
                <option value="ai_mock">AI mock interview (timed)</option>
              </select>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              />
              <select
                value={durationMinutes}
                onChange={(e) => {
                  setDurationMinutes(Number(e.target.value));
                  setCustomDuration("");
                }}
                aria-label="Interview duration"
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              >
                {PRESET_DURATIONS.map((m) => (
                  <option key={m} value={m}>
                    {m >= 60 ? `${m / 60} hour${m > 60 ? "s" : ""}` : `${m} minutes`}
                    {allowance && m > allowance.maxDurationMinutes ? " (Upgrade required)" : ""}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={240}
                value={customDuration}
                onChange={(e) => setCustomDuration(e.target.value)}
                placeholder="Custom duration in minutes (optional)"
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              />
              {format === "group" && (
                <input
                  type="number"
                  min={2}
                  max={allowance?.maxParticipants ?? 15}
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(Number(e.target.value))}
                  placeholder="Max participants"
                  className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
              )}
            </div>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Optional interview instructions or focus topics..."
              className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm"
            />
            <div className="flex flex-col gap-2 text-xs text-ur-ink">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={saveSessionOptIn}
                  onChange={(e) => setSaveSessionOptIn(e.target.checked)}
                  className="h-4 w-4 accent-ur-forest"
                />
                Save this interview session for future reference (optional — review feedback &amp; notes later)
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={recordingEnabled}
                  onChange={(e) => setRecordingEnabled(e.target.checked)}
                  className="h-4 w-4 accent-ur-forest"
                />
                Request participant recording consent before starting
              </label>
            </div>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Schedule session
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Invite Your Interview Partner */}
      {inviteRoomId && (
        <Card className="border-ur-emerald/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-ur-emerald-text" />
              Invite Your Interview Partner
            </CardTitle>
            <CardDescription>
              Enter details manually or upload a CSV / vCard (<code>.vcf</code>) contacts file.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSendInvites} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Partner full name"
                  className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="Partner email address"
                  className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-ur-border bg-ur-canvas px-3 py-2 text-xs font-medium text-ur-ink hover:border-ur-emerald/45">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV or vCard (.vcf) contacts
                <input type="file" accept=".csv,.vcf,text/csv,text/vcard" onChange={handleContactUpload} className="hidden" />
              </label>
              {parsedContacts.length > 0 && (
                <p className="text-xs text-ur-emerald-text">
                  Loaded {parsedContacts.length} contact(s):{" "}
                  {parsedContacts.map((c) => c.name).join(", ")}
                </p>
              )}
              <label className="flex cursor-pointer items-start gap-2 text-xs text-ur-ink">
                <input
                  type="checkbox"
                  required
                  checked={contactConsent}
                  onChange={(e) => setContactConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-ur-forest"
                />
                I confirm I have consent to process these contact details and send interview invitations.
              </label>
              <div className="flex gap-2">
                <Button type="submit" disabled={busy}>Send invitations</Button>
                <Button type="button" variant="ghost" onClick={() => setInviteRoomId(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Scheduled Sessions List */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ur-ink">Your scheduled sessions</h2>
        {loading ? (
          <div className="h-24 animate-pulse rounded-2xl bg-ur-surface" />
        ) : rooms.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-ur-slate">
              No video mock interviews scheduled yet. Create your first session above.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rooms.map((r) => (
              <Card key={r.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral">{r.format.replace(/_/g, " ")}</Badge>
                    <Badge variant={r.status === "live" ? "emerald" : "forest"}>{r.status}</Badge>
                  </div>
                  <CardTitle className="pt-1 text-base">{r.title}</CardTitle>
                  <CardDescription className="flex flex-wrap gap-3 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(r.scheduled_at).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {r.duration_minutes} min
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {r.interview_participants?.length ?? 1}/{r.max_participants}
                    </span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button size="sm" asChild>
                    <Link href={`/interview-centre/room/${r.id}`}>Open Room</Link>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setInviteRoomId(r.id)}>
                    <UserPlus className="h-3.5 w-3.5" />
                    Invite Partner
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
