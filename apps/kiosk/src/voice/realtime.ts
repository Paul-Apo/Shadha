import {
  MAX_FOLLOW_UPS,
  clientToolName,
  endDiscoveryEvent,
  performanceLine,
  hostResponse,
  type Language,
  type VoiceCall,
  type VoiceMode,
} from "@shada/shared";
import { z } from "zod";
import { voiceApi, VoiceRequestError } from "./api";
import { createPushToTalk, type Phase } from "./push-to-talk";

const callSchema = z.object({
  type: z.literal("function_call"),
  call_id: z.string(),
  name: z.string().transform(clientToolName),
  arguments: z.string(),
});
const responseSchema = z.object({
  status: z.string(),
  output: z.array(z.looseObject({ type: z.string() })).default([]),
  usage: z
    .object({
      input_tokens: z.number().int().nonnegative(),
      output_tokens: z.number().int().nonnegative(),
    })
    .nullish(),
});
const eventSchema = z.object({
  type: z.string(),
  call_id: z.string().optional(),
  name: z.string().optional(),
  arguments: z.string().optional(),
  item: z.unknown().optional(),
  item_id: z.string().optional(),
  delta: z.string().optional(),
  transcript: z.string().optional(),
  response: responseSchema.optional(),
  error: z.object({ event_id: z.string().nullish() }).optional(),
});
const argumentsSchema = z.record(z.string(), z.unknown());

interface ConnectionOptions {
  /** Preserve the visit limit when switching from text or reconnecting. */
  previousTurns?: number;
  sessionId: string;
  welcomeIndex?: number;
  language: Language;
  mode: VoiceMode;
  ptt: ReturnType<typeof createPushToTalk>;
  onPhase: (phase: Phase) => void;
  onReady: () => void;
  onStream: (stream: MediaStream | null) => void;
  /** The visitor's microphone while connected, for the level meter; null when closed. */
  onMic?: (stream: MediaStream | null) => void;
  onHeard?: (text: string) => void;
  currentLanguage?: () => Language;
  onTranscript: (text: string) => string | null | Promise<string>;
  onCaption: (side: "heard" | "saying", id: string, text: string, final: boolean) => void;
  onTurn: (itemId: string) => void;
  onLimit: (seconds: number) => void;
  onFailure: (error?: unknown) => void;
  onExpire: () => void;
  prepareNarration: (heard: string, draft: string, calls: VoiceCall[]) => string | null;
  onTool: (call: VoiceCall, signal: AbortSignal) => Promise<unknown>;
}

const INTERRUPT_PREFIX = "interrupt-";

/** Opens the connection on a visitor gesture. Closing also releases the microphone promptly. */
export function connectRealtime(options: ConnectionOptions) {
  // A successful HTTP handshake can still leave the peer stuck connecting.
  // Retry that transport once, before any conversation can be lost or replayed.
  let call = openPeer(options, () => {
    call = openPeer(options);
  });
  return {
    close: () => call.close(),
    finish: (line: string) => call.finish(line),
    sync: () => call.sync(),
    interrupt: () => call.interrupt(),
    announce: (reply: string) => call.announce(reply),
  };
}

function openPeer(options: ConnectionOptions, retry?: () => void) {
  const { sessionId, language, mode, ptt } = options;
  const abort = new AbortController();
  const audio = new Audio();
  audio.autoplay = true;
  let peer: RTCPeerConnection | undefined;
  let channel: RTCDataChannel | undefined;
  let mic: MediaStream | undefined;
  let ready = false;
  let interrupted = false;
  let finishing = false;
  let finalAudio = false;
  let stage = "session";
  let micEnabled = false;
  let lastPhase: Phase = "ready";
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let draining: ReturnType<typeof setTimeout> | undefined;
  let performance: string | null = null;
  let heard = "";
  let turnCalls: VoiceCall[] = [];
  // The initial response must be silent. A streamed audio answer cannot be
  // replaced safely once the visitor has heard the first sentence.
  function requestDraft() {
    send({ type: "response.create", response: { output_modalities: ["text"] } });
  }
  let visitorTurns = Math.min(options.previousTurns ?? 0, MAX_FOLLOW_UPS);
  let pendingTranscript: string | undefined;
  let transcriptTimer: ReturnType<typeof setTimeout> | undefined;
  let activeLanguage = language;
  async function answer(text: string) {
    if (!pendingTranscript) return;
    pendingTranscript = undefined;
    clearTimeout(transcriptTimer);
    // Send once, even if transcription timed out. Session rules and catalog stay in force.
    if (++visitorTurns === MAX_FOLLOW_UPS + 1) send(endDiscoveryEvent());
    const reply = options.onTranscript(text);
    const caption = typeof reply === "string" || reply === null ? reply : await reply;
    if (abort.signal.aborted || finishing) return;
    const selected = options.currentLanguage?.() ?? language;
    if (selected !== activeLanguage) {
      const context = await voiceApi.language(
        { sessionId, language: selected, mode, welcomeIndex: options.welcomeIndex },
        abort.signal,
      );
      if (abort.signal.aborted || finishing) return;
      send({
        type: "session.update",
        session: {
          type: "realtime",
          instructions: context.instructions,
          audio: { input: { transcription: context.transcription } },
        },
      });
      activeLanguage = selected;
    }
    performance = performanceLine(text, selected);
    heard = text;
    turnCalls = [];
    if (caption) send(hostResponse(caption));
    else requestDraft();
  }
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let responsesWithAudio = 0;
  let toolRounds = 0;
  let handlingTools = false;
  // Only gestures and side-panel picks may run before response.done. Reuse their outputs there.
  const reactions = new Map<string, Promise<unknown>>();
  function react(raw: unknown) {
    const parsed = callSchema.safeParse(raw);
    if (!parsed.success) return;
    const { call_id, name, arguments: json } = parsed.data;
    if (
      !["express", "greet", "hop", "bow", "show"].includes(name) ||
      processed.has(call_id) ||
      reactions.has(call_id)
    )
      return;
    try {
      const args = argumentsSchema.parse(JSON.parse(json));
      if (name === "show" && args.view !== "picks") return;
      reactions.set(
        call_id,
        options
          .onTool({ name, arguments: args }, abort.signal)
          .catch(() => ({ error: "Could not react" })),
      );
    } catch {
      /* Invalid arguments are reported in the normal tool loop. */
    }
  }
  const processed = new Set<string>();

  function close(preservePress = false) {
    if (abort.signal.aborted) return;
    abort.abort();
    if (!preservePress) ptt.clear();
    ptt.setPhase("ready");
    clearTimeout(transcriptTimer);
    clearTimeout(expiry);
    clearTimeout(deadline);
    clearTimeout(draining);
    clearTimeout(waiting);
    mic?.getTracks().forEach((track) => track.stop());
    options.onMic?.(null);
    channel?.close();
    peer?.close();
    audio.pause();
    audio.srcObject = null;
    options.onStream(null);
  }

  function fail(error?: unknown) {
    if (abort.signal.aborted) return;
    if (finishing) {
      close();
      return;
    }
    // Never log audio, captions, session secrets or raw upstream messages.
    console.warn(
      "Voice connection ended",
      stage,
      peer?.iceConnectionState,
      error instanceof VoiceRequestError
        ? error.status
        : error instanceof Error
          ? error.name
          : "timeout or transport",
    );
    if (
      !ready &&
      retry &&
      stage === "WebRTC" &&
      !(error instanceof DOMException && error.name === "NotAllowedError")
    ) {
      close(true);
      retry();
      return;
    }
    close();
    options.onFailure(error);
  }

  function send(event: object) {
    if (channel?.readyState === "open") channel.send(JSON.stringify(event));
  }

  function sync() {
    if (abort.signal.aborted) return;
    if (mode === "push_to_talk") {
      const end = ptt.sync(ready);
      if (end === "commit") {
        // The data channel and RTP audio use different transports. Let final RTP frames arrive.
        waiting = setTimeout(() => fail(), 18_000);
        draining = setTimeout(() => {
          send({ type: "input_audio_buffer.commit" });
        }, 120);
      }
      if (end === "clear") send({ type: "input_audio_buffer.clear" });
    }
    const phase = ptt.phase();
    const enabled =
      ready &&
      (mode === "quiet" ? phase !== "thinking" && phase !== "speaking" : phase === "listening");
    if (mode === "push_to_talk" && enabled && !micEnabled)
      send({ type: "input_audio_buffer.clear" });
    if (enabled !== micEnabled) {
      micEnabled = enabled;
      mic?.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }
    const changed = lastPhase !== phase;
    lastPhase = phase;
    if (changed) options.onPhase(phase);
  }

  function phase(next: Phase) {
    clearTimeout(waiting);
    if (next === "thinking") waiting = setTimeout(() => fail(), 18_000);
    ptt.setPhase(next);
    sync();
  }

  async function handleResponse(response: z.infer<typeof responseSchema>) {
    if (response.usage) {
      void voiceApi
        .usage(
          {
            sessionId,
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens,
          },
          abort.signal,
        )
        .catch(() => undefined);
    }
    if (interrupted) return;
    if (response.status === "incomplete" || response.status === "cancelled") {
      // A capped reply does not invalidate the WebRTC session.
      handlingTools = false;
      if (!responsesWithAudio && ptt.phase() === "thinking") phase("ready");
      return;
    }
    if (response.status === "failed") {
      fail();
      return;
    }
    const calls =
      response.status === "completed"
        ? response.output.flatMap((item) => {
            const call = callSchema.safeParse(item);
            return call.success && !processed.has(call.data.call_id) ? [call.data] : [];
          })
        : [];
    if (calls.length) {
      if (++toolRounds > 5) {
        fail();
        return;
      }
      // Finish every call from this response before asking the model to continue.
      handlingTools = true;
      phase("thinking");
      for (const call of calls) {
        processed.add(call.call_id);
        let result: unknown = { error: "Invalid tool arguments." };
        try {
          const args = argumentsSchema.safeParse(JSON.parse(call.arguments));
          if (args.success) {
            turnCalls.push({ name: call.name, arguments: args.data });
            result = await (reactions.get(call.call_id) ??
              options.onTool({ name: call.name, arguments: args.data }, abort.signal));
          }
          reactions.delete(call.call_id);
        } catch {
          result = { error: "This action could not be completed." };
        }
        if (abort.signal.aborted || interrupted || finishing) return;
        send({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: call.call_id,
            output: JSON.stringify(result),
          },
        });
      }
      // A direct performance ends on the gesture. Leave no room for an unrelated sales pitch.
      if (performance && calls[0]?.name === "express") {
        send(hostResponse(performance));
        performance = null;
      } else {
        const line = options.prepareNarration(heard, "", turnCalls);
        if (line) send(hostResponse(line));
        else requestDraft();
      }
      return;
    }
    handlingTools = false;
    const messages = response.output.filter(
      (item) => item.type === "message" && Array.isArray(item.content),
    );
    const draft = messages
      .flatMap(
        (item) =>
          z
            .array(z.object({ type: z.string(), text: z.string().optional() }))
            .safeParse(item.content).data ?? [],
      )
      .filter((part) => part.type === "output_text" || part.type === "text")
      .map((part) => part.text)
      .join(" ")
      .trim();
    if (draft) {
      const line = options.prepareNarration(heard, draft, turnCalls);
      // Keep just the words the visitor hears in the conversation.
      for (const message of messages)
        if (typeof message.id === "string")
          send({ type: "conversation.item.delete", item_id: message.id });
      phase("thinking");
      send(hostResponse(line ?? draft));
      return;
    }
    if (
      responsesWithAudio === 0 &&
      !response.output.some(
        (item) =>
          item.type === "message" &&
          Array.isArray(item.content) &&
          item.content.some(
            (part: unknown) =>
              typeof part === "object" &&
              part !== null &&
              "type" in part &&
              (part.type === "output_audio" || part.type === "audio"),
          ),
      )
    )
      phase("ready");
  }

  function onMessage(message: MessageEvent<string>) {
    if (abort.signal.aborted) return;
    let decoded: unknown;
    try {
      decoded = JSON.parse(message.data);
    } catch {
      return;
    }
    const result = eventSchema.safeParse(decoded);
    if (!result.success) return;
    const event = result.data;
    if (finishing) {
      if (event.type === "output_audio_buffer.started") {
        finalAudio = true;
        audio.muted = false;
      }
      if (finalAudio && event.type === "output_audio_buffer.stopped") close();
      return;
    }
    if (process.env.NODE_ENV === "development") console.debug("[realtime]", event.type);
    if (
      interrupted &&
      (event.type.startsWith("response.") || event.type.startsWith("output_audio_buffer."))
    )
      return;
    switch (event.type) {
      case "session.created":
        clearTimeout(deadline);
        stage = "connected";
        ready = true;
        options.onReady();
        sync();
        break;
      case "input_audio_buffer.speech_started":
        if (mode === "quiet") phase("listening");
        break;
      case "input_audio_buffer.speech_stopped":
        if (mode === "quiet") phase("thinking");
        break;
      case "input_audio_buffer.committed":
        interrupted = false;
        toolRounds = 0;
        if (event.item_id) options.onTurn(event.item_id);
        // Give transcription a bounded window to apply the same pairing rule as text.
        pendingTranscript = event.item_id ?? "unknown";
        transcriptTimer = setTimeout(() => void answer("").catch(fail), 3000);
        break;
      case "conversation.item.input_audio_transcription.delta":
      case "conversation.item.input_audio_transcription.completed":
      case "response.output_audio_transcript.delta":
      case "response.output_audio_transcript.done": {
        if (
          event.type === "conversation.item.input_audio_transcription.completed" &&
          event.transcript
        )
          options.onHeard?.(event.transcript);
        if (
          event.type === "conversation.item.input_audio_transcription.completed" &&
          event.item_id === pendingTranscript
        )
          void answer(event.transcript ?? "").catch(fail);
        const text = event.transcript ?? event.delta;
        if (event.item_id && text)
          options.onCaption(
            event.type.startsWith("conversation.") ? "heard" : "saying",
            event.item_id,
            text,
            event.transcript !== undefined,
          );
        break;
      }
      case "output_audio_buffer.started":
        audio.muted = false;
        responsesWithAudio++;
        phase("speaking");
        break;
      case "output_audio_buffer.stopped":
      case "output_audio_buffer.cleared":
        responsesWithAudio = Math.max(0, responsesWithAudio - 1);
        if (responsesWithAudio === 0 && !handlingTools && ptt.phase() === "speaking")
          phase("ready");
        break;
      case "response.function_call_arguments.done":
        react({ ...event, type: "function_call" });
        break;
      case "response.output_item.done":
        react(event.item);
        break;
      case "response.done":
        if (event.response) void handleResponse(event.response).catch(fail);
        break;
      case "error":
        // Interrupting playback can race the model (nothing left to cancel); that isn't a failure.
        if (event.error?.event_id?.startsWith(INTERRUPT_PREFIX)) break;
        fail();
        break;
    }
  }

  async function open() {
    try {
      deadline = setTimeout(() => fail(), 30_000);
      // Check the kill switch before requesting microphone permission.
      const secret = await voiceApi.session(
        { sessionId, language, mode, welcomeIndex: options.welcomeIndex },
        abort.signal,
      );
      if (abort.signal.aborted) return;
      stage = "microphone";
      options.onLimit(secret.maxSeconds);
      expiry = setTimeout(() => {
        close();
        options.onExpire();
      }, secret.maxSeconds * 1000);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (abort.signal.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      clearTimeout(deadline);
      deadline = setTimeout(() => fail(), retry ? 18_000 : 25_000);
      stage = "WebRTC";
      mic = stream;
      options.onMic?.(stream);
      peer = new RTCPeerConnection();
      peer.addEventListener("connectionstatechange", () => {
        if (peer?.connectionState === "failed") fail();
      });
      peer.addEventListener("track", (event) => {
        if (abort.signal.aborted) return;
        const remote = event.streams[0] ?? new MediaStream([event.track]);
        audio.srcObject = remote;
        options.onStream(remote);
        void audio.play().catch(fail);
      });
      for (const track of stream.getAudioTracks()) {
        track.enabled = false;
        peer.addTrack(track, stream);
      }
      channel = peer.createDataChannel("oai-events");
      channel.addEventListener("message", onMessage);
      channel.addEventListener("close", () => fail());
      channel.addEventListener("error", () => fail());
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const answer = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        headers: { Authorization: `Bearer ${secret.value}`, "Content-Type": "application/sdp" },
        body: offer.sdp ?? "",
        signal: abort.signal,
      });
      if (!answer.ok) {
        stage = "WebRTC HTTP " + answer.status;
        throw new Error("Call setup failed");
      }
      await peer.setRemoteDescription({ type: "answer", sdp: await answer.text() });
    } catch (error) {
      fail(error);
    }
  }

  function interrupt() {
    if (!ready || abort.signal.aborted || ptt.phase() !== "speaking") return;
    // response.done may already have arrived while the speaker is still playing.
    // Stop local playback immediately and clear the remote buffer without deleting the visitor turn.
    interrupted = true;
    audio.muted = true;
    responsesWithAudio = 0;
    handlingTools = false;
    performance = null;
    send({ type: "response.cancel", event_id: INTERRUPT_PREFIX + crypto.randomUUID() });
    send({ type: "output_audio_buffer.clear", event_id: INTERRUPT_PREFIX + crypto.randomUUID() });
    phase("ready");
  }

  void open();
  function announce(reply: string) {
    if (!ready || abort.signal.aborted || ptt.phase() !== "ready" || ptt.held()) return;
    interrupted = false;
    phase("thinking");
    send(hostResponse(reply));
  }
  // Checkout ends the server visit. Release the mic immediately and allow only a
  // single, tool-free closing line on the existing connection.
  function finish(line: string) {
    if (!ready || abort.signal.aborted) {
      close();
      return;
    }
    finishing = true;
    clearTimeout(waiting);
    clearTimeout(transcriptTimer);
    clearTimeout(draining);
    mic?.getTracks().forEach((track) => track.stop());
    mic = undefined;
    options.onMic?.(null);
    if (ptt.phase() !== "ready") {
      send({ type: "response.cancel", event_id: INTERRUPT_PREFIX + crypto.randomUUID() });
      send({ type: "output_audio_buffer.clear", event_id: INTERRUPT_PREFIX + crypto.randomUUID() });
    }
    const closing = hostResponse(line);
    send({ ...closing, response: { ...closing.response, conversation: "none" } });
    deadline = setTimeout(() => close(), 15000);
  }
  return { close, sync, announce, interrupt, finish };
}
