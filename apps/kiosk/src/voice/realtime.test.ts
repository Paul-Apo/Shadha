import { afterEach, expect, it, vi } from "vitest";
import { createPushToTalk } from "./push-to-talk";
import { connectRealtime } from "./realtime";

vi.mock("./api", () => ({
  voiceApi: { session: async () => ({ value: "sample", maxSeconds: 90 }) },
}));
afterEach(() => vi.unstubAllGlobals());

it("reacts at tool arguments, only once, then requests a short spoken line", async () => {
  const channel = Object.assign(new EventTarget(), {
    readyState: "open",
    send: vi.fn(),
    close: vi.fn(),
  });
  const emit = (type: string, fields: object = {}) =>
    channel.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify({ type, ...fields }) }),
    );
  const connected = vi.fn();
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [], getTracks: () => [] }) },
  });
  vi.stubGlobal(
    "Audio",
    class {
      pause = vi.fn();
    },
  );
  vi.stubGlobal(
    "RTCPeerConnection",
    class extends EventTarget {
      createDataChannel = () => channel;
      createOffer = async () => ({ sdp: "sample" });
      setLocalDescription = vi.fn();
      setRemoteDescription = connected;
      close = vi.fn();
    },
  );
  vi.stubGlobal("fetch", async () => new Response("sample"));
  const onTool = vi.fn().mockResolvedValue({ ok: true }),
    onHeard = vi.fn(),
    onFailure = vi.fn();
  const call = connectRealtime({
    sessionId: "sample",
    language: "en",
    mode: "push_to_talk",
    ptt: createPushToTalk(),
    onHeard,
    onFailure,
    onTool,
    onTranscript: () => null,
    onReady: vi.fn(),
    onLimit: vi.fn(),
    onExpire: vi.fn(),
    onStream: vi.fn(),
    onPhase: vi.fn(),
    onTurn: vi.fn(),
    onCaption: vi.fn(),
  });
  try {
    await vi.waitFor(() => expect(connected).toHaveBeenCalled());
    emit("session.created");
    emit("input_audio_buffer.committed", { item_id: "voice" });
    emit("conversation.item.input_audio_transcription.completed", {
      item_id: "voice",
      transcript: "Can you be happy?",
    });
    expect(onHeard).toHaveBeenCalledWith("Can you be happy?");
    const face = {
      name: "express",
      call_id: "face",
      arguments: JSON.stringify({ emotion: "happy" }),
    };
    emit("response.function_call_arguments.done", face);
    expect(onTool).toHaveBeenCalledWith(
      { name: "express", arguments: { emotion: "happy" } },
      expect.anything(),
    );
    const item = { type: "function_call", ...face };
    emit("response.output_item.done", { item });
    emit("response.function_call_arguments.done", {
      name: "checkout",
      call_id: "irreversible",
      arguments: "{}",
    });
    emit("response.done", { response: { output: [item], status: "completed" } });
    await vi.waitFor(() =>
      expect(channel.send).toHaveBeenCalledWith(expect.stringContaining("Haha, like this!")),
    );
    expect(onTool).toHaveBeenCalledTimes(1);
    expect(channel.send).toHaveBeenCalledWith(expect.stringContaining("function_call_output"));
    const ended = () =>
      channel.send.mock.calls.filter(([event]) => String(event).includes("Discovery is over"));
    expect(ended()).toHaveLength(0);
    for (const id of ["second", "third", "fourth", "fifth"]) {
      emit("input_audio_buffer.committed", { item_id: id });
      emit("conversation.item.input_audio_transcription.completed", {
        item_id: id,
        transcript: "I like welcoming friends.",
      });
      expect(ended()).toHaveLength(id === "second" || id === "third" ? 0 : 1);
    }
    expect(ended()).toHaveLength(1);
    expect(JSON.parse(String(ended()[0]?.[0]))).toMatchObject({
      type: "conversation.item.create",
      item: { role: "system" },
    });
    expect(onFailure).not.toHaveBeenCalled();
  } finally {
    call.close();
  }
});
