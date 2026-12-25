"use client";

import * as React from "react";
import {
  Mic,
  MicOff,
  Monitor,
  Phone,
  PhoneOff,
  ShieldCheck,
  Video,
  VideoOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CallSession {
  id: string;
  conversation_id: string;
  caller_user_id: string;
  callerName?: string;
  call_type: "audio" | "video";
  status: "ringing" | "active" | "declined" | "missed" | "ended";
  max_participants: number;
  recording_enabled: boolean;
  started_at?: string | null;
}

export function InChatCallPanel({
  call,
  isIncoming,
  onAccept,
  onDecline,
  onEnd,
  onToggleRecordingConsent,
}: {
  call: CallSession;
  isIncoming: boolean;
  onAccept: (callId: string) => void;
  onDecline: (callId: string) => void;
  onEnd: (callId: string) => void;
  onToggleRecordingConsent: (callId: string, consent: boolean) => void;
}) {
  const [micOn, setMicOn] = React.useState(true);
  const [camOn, setCamOn] = React.useState(call.call_type === "video");
  const [screenOn, setScreenOn] = React.useState(false);
  const [recordingConsent, setRecordingConsent] = React.useState(false);
  const [mediaError, setMediaError] = React.useState<string | null>(null);
  const [elapsed, setElapsed] = React.useState(0);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);

  React.useEffect(() => {
    window.dispatchEvent(new CustomEvent("upwardrole:call-active", { detail: { active: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent("upwardrole:call-active", { detail: { active: false } }));
    };
  }, []);

  React.useEffect(() => {
    if (call.status !== "active") return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [call.status]);

  React.useEffect(() => {
    if (isIncoming || call.status === "ended") return;
    let active = true;
    async function initMedia() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaError("Camera/microphone access is unavailable in this browser.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: call.call_type === "video",
        });
        if (!active) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch {
        setMediaError("Microphone or camera permission was denied. Check browser settings.");
      }
    }
    void initMedia();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, [call.call_type, call.status, isIncoming]);

  function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = next;
    });
  }

  function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    streamRef.current?.getVideoTracks().forEach((tr) => {
      tr.enabled = next;
    });
  }

  async function toggleScreenShare() {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError("Screen sharing is not supported on this device.");
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      if (videoRef.current) videoRef.current.srcObject = display;
      setScreenOn(true);
      display.getVideoTracks()[0]?.addEventListener("ended", () => {
        setScreenOn(false);
        if (videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
      });
    } catch {
      // User cancelled
    }
  }

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  return (
    <div
      role="dialog"
      aria-label={`${call.call_type} call`}
      className="rounded-2xl border border-ur-emerald/45 bg-ur-forest p-4 text-white shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-sm font-semibold">
            {isIncoming
              ? `Incoming ${call.call_type} call from ${call.callerName ?? "Member"}`
              : `${call.call_type === "video" ? "Video" : "Audio"} call · ${
                  call.status === "ringing" ? "Ringing..." : `Live ${mm}:${ss}`
                }`}
          </p>
          <p className="flex items-center gap-1 text-[11px] text-white/75">
            <ShieldCheck className="h-3.5 w-3.5 text-ur-lime" />
            Max {call.max_participants} participants · Recording {call.recording_enabled ? "ON (all consented)" : "OFF"}
          </p>
        </div>
        <Badge variant="emerald">
          {call.status === "ringing" ? "Ringing" : `${mm}:${ss}`}
        </Badge>
      </div>

      {mediaError && (
        <p className="mt-2 rounded-lg bg-white/10 px-3 py-1.5 text-[11px] text-ur-lime">
          {mediaError}
        </p>
      )}

      {!isIncoming && call.call_type === "video" && (
        <div className="mt-3 overflow-hidden rounded-xl bg-black/40">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="h-44 w-full object-cover"
          />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {isIncoming ? (
          <div className="flex gap-2">
            <Button
              size="sm"
              className="bg-ur-lime text-[#17251F] hover:bg-[#b8df90]"
              onClick={() => onAccept(call.id)}
            >
              <Phone className="h-4 w-4" /> Accept
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onDecline(call.id)}
            >
              <PhoneOff className="h-4 w-4" /> Decline
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" className="border-white/25 bg-white/10 text-white hover:bg-white/20" onClick={toggleMic} aria-label={micOn ? "Mute microphone" : "Unmute microphone"}>
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </Button>
            {call.call_type === "video" && (
              <>
                <Button size="sm" variant="outline" className="border-white/25 bg-white/10 text-white hover:bg-white/20" onClick={toggleCam} aria-label={camOn ? "Turn camera off" : "Turn camera on"}>
                  {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                </Button>
                <Button size="sm" variant="outline" className="border-white/25 bg-white/10 text-white hover:bg-white/20" onClick={toggleScreenShare} aria-label="Share screen">
                  <Monitor className="h-4 w-4" />
                  {screenOn ? "Sharing" : "Share"}
                </Button>
              </>
            )}
            <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={recordingConsent}
                onChange={(e) => {
                  setRecordingConsent(e.target.checked);
                  onToggleRecordingConsent(call.id, e.target.checked);
                }}
              />
              Consent to record
            </label>
            <Button size="sm" variant="destructive" onClick={() => onEnd(call.id)}>
              <PhoneOff className="h-4 w-4" /> End
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
