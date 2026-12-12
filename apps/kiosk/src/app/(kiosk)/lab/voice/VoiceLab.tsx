"use client";

import { Button, cx } from "@shada/ui";
import { useRef, useState } from "react";
import { microphoneAllowed } from "@/voice/VoiceGuide";
import { type Check, type StepId, STEPS, labApi, proxyFix } from "./checks";

const initial = (): Check[] => STEPS.map((step) => ({ ...step, status: "pending" }));

const COLORS: Record<Check["status"], string> = {
  pending: "bg-line",
  running: "bg-gold animate-shimmer",
  pass: "bg-ink",
  fail: "bg-alert",
};

export function VoiceLab() {
  const [checks, setChecks] = useState(initial);
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const audio = useRef<HTMLAudioElement>(null);

  function set(id: StepId, patch: Partial<Check>) {
    setChecks((all) => all.map((check) => (check.id === id ? { ...check, ...patch } : check)));
  }
  const pass = (id: StepId, detail?: string) =>
    set(id, { status: "pass", ...(detail && { detail }) });
  const fail = (id: StepId, fix: string, detail?: string) => {
    set(id, { status: "fail", fix, ...(detail && { detail }) });
    return false;
  };

  async function run() {
    setRunning(true);
    setChecks(initial());
    setEvents([]);
    let sessionId: string | undefined;
    let peer: RTCPeerConnection | undefined;
    let mic: MediaStream | undefined;
    try {
      // The Run tap is the user gesture that lets audio play and the mic prompt appear.
      void audio.current?.play().catch(() => undefined);
      await steps();
    } finally {
      peer?.close();
      mic?.getTracks().forEach((track) => track.stop());
      if (sessionId) await labApi.endSession(sessionId).catch(() => undefined);
      setRunning(false);
    }

    async function steps(): Promise<boolean> {
      set("secure", { status: "running" });
      if (!microphoneAllowed()) {
        return fail(
          "secure",
          "Open the kiosk over https, or on this machine at http://localhost:3000.",
        );
      }
      pass("secure");

      set("proxy", { status: "running" });
      const health = await labApi.health();
      if (!health.ok) return fail("proxy", proxyFix(health.status), `HTTP ${health.status}`);
      pass("proxy");

      set("env", { status: "running" });
      const { models, checks: apiChecks } = health.data;
      const broken = apiChecks.filter((check) => !check.ok);
      const summary = `${models.realtime} · ${models.transcription} · ${models.text} · voice ${models.voice}`;
      if (broken.length) {
        return fail(
          "env",
          broken.map((check) => `${check.name}: ${check.fix ?? ""}`).join("\n"),
          summary,
        );
      }
      pass("env", summary);

      set("text", { status: "running" });
      const visit = await labApi.startSession();
      if (!visit.ok) return fail("text", proxyFix(visit.status), "Could not start a visit");
      sessionId = visit.data.sessionId;
      const text = await labApi.text(sessionId);
      if (!text.ok) {
        fail(
          "text",
          'The API could not get a text answer. Check the API log for "OpenAI request failed".',
        );
      } else {
        pass("text", text.data.reply);
      }

      set("mic", { status: "running" });
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        pass("mic");
      } catch (error) {
        const name = error instanceof Error ? error.name : "Error";
        return fail(
          "mic",
          name === "NotAllowedError"
            ? "The microphone is blocked. Allow it in the browser's site settings and run again."
            : "No microphone found. Plug one in and run again.",
          name,
        );
      }

      set("mint", { status: "running" });
      const secret = await labApi.mint(sessionId);
      if (!secret.ok) {
        return fail(
          "mint",
          secret.code === "voice_disabled"
            ? "Set VOICE_ENABLED=true in the API's env and restart it."
            : 'OpenAI refused the session. Check the API log for "OpenAI request failed".',
          secret.code ?? `HTTP ${secret.status}`,
        );
      }
      pass("mint", `Session lasts up to ${secret.data.maxSeconds} s`);

      set("webrtc", { status: "running" });
      peer = new RTCPeerConnection();
      const seen: string[] = [];
      let resolveDone: (ok: boolean) => void = () => undefined;
      const done = new Promise<boolean>((resolve) => (resolveDone = resolve));
      let heard = false;
      peer.addEventListener("track", (event) => {
        if (!audio.current) return;
        audio.current.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        void audio.current
          .play()
          .then(() => (heard = true))
          .catch(() => undefined);
      });
      mic.getAudioTracks().forEach((track) => {
        track.enabled = false;
        peer?.addTrack(track, mic as MediaStream);
      });
      const channel = peer.createDataChannel("oai-events");
      channel.addEventListener("message", (message: MessageEvent<string>) => {
        try {
          const event: unknown = JSON.parse(message.data);
          const type =
            typeof event === "object" && event && "type" in event ? String(event.type) : "?";
          seen.push(type);
          setEvents([...seen]);
          if (type === "session.created") {
            channel.send(
              JSON.stringify({
                type: "response.create",
                response: { instructions: "Say hello in one short sentence." },
              }),
            );
          }
          if (type === "response.done") resolveDone(true);
        } catch {
          // Ignore anything that is not JSON.
        }
      });
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const answer = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret.data.value}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp ?? "",
      }).catch(() => null);
      if (!answer?.ok) {
        return fail(
          "webrtc",
          answer
            ? "OpenAI refused the call setup. The session may have expired; run again."
            : "The browser could not reach api.openai.com. Check the network, firewall or a content blocker.",
          answer ? `HTTP ${answer.status}` : "network",
        );
      }
      await peer.setRemoteDescription({ type: "answer", sdp: await answer.text() });
      pass("webrtc");

      set("audio", { status: "running" });
      set("events", { status: "running" });
      const finished = await Promise.race([
        done,
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 15_000)),
      ]);
      if (heard) pass("audio");
      else {
        fail("audio", "No sound played. Check the speaker and volume, then tap Run again.");
      }
      if (!finished) {
        return fail("events", "No reply arrived within 15 s. Check the API log and run again.");
      }
      pass("events", `${seen.length} events`);
      return true;
    }
  }

  return (
    <section className="max-w-180">
      <Button
        onClick={() => void run()}
        disabled={running}
        className="mb-4"
        data-testid="voice-lab-run"
      >
        {running ? "Running…" : "Run checks"}
      </Button>
      <ol className="flex flex-col gap-2" data-testid="voice-lab-checks">
        {checks.map((check) => (
          <li key={check.id} className="flex gap-4" data-step={check.id} data-status={check.status}>
            <span className={cx("mt-1 size-2 shrink-0 rounded-round", COLORS[check.status])} />
            <div>
              <p className="type-body-strong">
                {check.label} <span className="type-caption text-ink-muted">· {check.status}</span>
              </p>
              {check.detail && <p className="type-caption text-ink-muted">{check.detail}</p>}
              {check.fix && (
                <p className="whitespace-pre-line type-caption text-alert">Fix: {check.fix}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
      {events.length > 0 && (
        <details className="mt-4" open>
          <summary className="type-body-strong">Realtime events received</summary>
          <ol className="mt-1 columns-2 type-caption" data-testid="voice-lab-events">
            {events.map((type, index) => (
              <li key={index}>{type}</li>
            ))}
          </ol>
        </details>
      )}
      <audio ref={audio} autoPlay hidden />
    </section>
  );
}
