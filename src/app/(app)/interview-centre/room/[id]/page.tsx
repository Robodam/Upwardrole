"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Send,
  Video,
  VideoOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface RoomDetail {
  id: string;
  title: string;
  format: string;
  duration_minutes: number;
  status: string;
  scheduled_at: string;
  instructions: string | null;
  recording_enabled: boolean;
  interview_participants: Array<{ id: string; partner_name: string | null; rsvp_status: string; role: string }>;
}

interface RoomMsg {
  id: string;
  body: string;
  message_type: string;
  created_at: string;
}

export default function InterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const roomId = params?.id;

  const [room, setRoom] = React.useState<RoomDetail | null>(null);
  const [messages, setMessages] = React.useState<RoomMsg[]>([]);
  const [isHost, setIsHost] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [micOn, setMicOn] = React.useState(true);
  const [camOn, setCamOn] = React.useState(true);
  const [sharing, setSharing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [consentChecked, setConsentChecked] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/interview-centre/rooms/${roomId}`);
      if (res.ok) {
        const json = await res.json();
        setRoom(json.data.room);
        setMessages(json.data.messages ?? []);
        setIsHost(Boolean(json.data.isHost));
      }
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function sendMsg(e: React.FormEvent, messageType: "chat" | "reschedule" | "cancel" = "chat") {
    e.preventDefault();
    if (!draft.trim() && messageType === "chat") return;
    await fetch(`/api/v1/interview-centre/rooms/${roomId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body:
          draft.trim() ||
          (messageType === "reschedule"
            ? "Requested to reschedule this session."
            : "Requested to cancel this session."),
        messageType,
      }),
    });
    setDraft("");
    load();
  }

  async function updateStatus(status: "live" | "ended") {
    await fetch(`/api/v1/interview-centre/rooms/${roomId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-ur-slate">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading interview room...
      </div>
    );
  }

  if (!room) {
    return (
      <Card>
        <CardContent className="space-y-3 p-8">
          <p className="text-sm text-ur-slate">Interview room not found or access restricted.</p>
          <Button variant="outline" asChild>
            <Link href="/interview-centre">Back to Interview Centre</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/interview-centre">
            <ArrowLeft className="h-4 w-4" /> Back to Interview Centre
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant={room.status === "live" ? "emerald" : "neutral"}>{room.status}</Badge>
          <Badge variant="forest">{room.duration_minutes} min</Badge>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{room.title}</CardTitle>
            <CardDescription>
              Scheduled {new Date(room.scheduled_at).toLocaleString()} · Waiting room active
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl bg-[#10201a] p-6 text-center text-white">
              <Video className="h-10 w-10 text-ur-lime" />
              <p className="font-display text-base font-semibold">
                {room.status === "live" ? "Session live (controls ready)" : "Waiting room ready"}
              </p>
              <p className="max-w-md text-xs text-white/75">
                Configure <code>DAILY_API_KEY</code> to attach cloud WebRTC video streams for this room.
                Use pre-interview messaging on the right to coordinate before starting.
              </p>
            </div>

            {room.recording_enabled && (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-ur-amber/35 bg-ur-amber-bg p-3 text-xs text-[var(--ur-amber-text)]">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={async (e) => {
                    setConsentChecked(e.target.checked);
                    await fetch(`/api/v1/interview-centre/rooms/${roomId}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ recordingConsent: e.target.checked }),
                    });
                  }}
                  className="h-4 w-4 accent-ur-forest"
                />
                I consent to this mock interview session being recorded for review.
              </label>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant={micOn ? "outline" : "destructive"} size="sm" onClick={() => setMicOn((v) => !v)}>
                {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {micOn ? "Mute" : "Unmute"}
              </Button>
              <Button variant={camOn ? "outline" : "destructive"} size="sm" onClick={() => setCamOn((v) => !v)}>
                {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                {camOn ? "Camera On" : "Camera Off"}
              </Button>
              <Button variant={sharing ? "secondary" : "outline"} size="sm" onClick={() => setSharing((v) => !v)}>
                <MonitorUp className="h-4 w-4" />
                {sharing ? "Stop Sharing" : "Share Screen"}
              </Button>
              {isHost && room.status !== "live" && (
                <Button size="sm" onClick={() => updateStatus("live")}>Start Session</Button>
              )}
              {isHost && (
                <Button variant="destructive" size="sm" onClick={() => updateStatus("ended")}>
                  <PhoneOff className="h-4 w-4" /> End Meeting
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Pre-interview chat</CardTitle>
            <CardDescription>
              {room.interview_participants.length} participant(s) invited
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-3">
            <div className="max-h-72 flex-1 space-y-2 overflow-y-auto rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              {messages.length === 0 ? (
                <p className="text-ur-slate">Send preparation notes or reschedule requests before joining.</p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="rounded-lg bg-ur-surface p-2 shadow-2xs">
                    {m.message_type !== "chat" && (
                      <Badge variant="amber" className="mb-1 text-[10px]">{m.message_type}</Badge>
                    )}
                    <p className="text-ur-ink">{m.body}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={(e) => sendMsg(e, "chat")} className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message..."
                className="h-9 flex-1 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs"
              />
              <Button type="submit" size="icon" className="h-9 w-9" aria-label="Send message">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={(e) => sendMsg(e, "reschedule")}>
                Request reschedule
              </Button>
              <Button size="sm" variant="ghost" className="flex-1 text-xs" onClick={(e) => sendMsg(e, "cancel")}>
                Request cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
