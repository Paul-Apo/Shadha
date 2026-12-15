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
  let now = 0;
  const ptt = createPushToTalk(() => now);
  const call = connectRealtime({
    sessionId: "sample",
    language: "en",
    mode: "push_to_talk",
    ptt,
    onHeard,
    onFailure,
    onTool,
    prepareNarration: (_heard, draft) =>
      draft.includes("AED") ? "An approved historical scene." : null,
    onTranscript: (text) =>
      text === "Notify the maker" ? Promise.resolve("Trial request sent") : null,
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
      name: "set_facial_emotion",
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
      expect(ended()).toHaveLength(id === "second" ? 0 : 1);
    }
    expect(ended()).toHaveLength(1);
    expect(JSON.parse(String(ended()[0]?.[0]))).toMatchObject({
      type: "conversation.item.create",
      item: { role: "system" },
    });
    emit("output_audio_buffer.started");
    call.interrupt();
    ptt.press("key:Space");
    call.sync();
    expect(ptt.phase()).toBe("listening");
    emit("output_audio_buffer.cleared");
    emit("response.done", { response: { status: "cancelled" } });
    expect(ptt.phase()).toBe("listening");
    expect(channel.send).toHaveBeenCalledWith(expect.stringContaining("response.cancel"));
    expect(channel.send).toHaveBeenCalledWith(expect.stringContaining("output_audio_buffer.clear"));
    expect(channel.send).not.toHaveBeenCalledWith(
      expect.stringContaining("conversation.item.delete"),
    );
    now += 600;
    ptt.release("key:Space");
    call.sync();
    await vi.waitFor(() =>
      expect(channel.send).toHaveBeenCalledWith(
        expect.stringContaining("input_audio_buffer.commit"),
      ),
    );
    emit("input_audio_buffer.committed", { item_id: "context" });
    emit("conversation.item.input_audio_transcription.completed", {
      item_id: "context",
      transcript: "For my mother",
    });
    expect(JSON.parse(channel.send.mock.calls.at(-1)?.[0])).toMatchObject({
      type: "response.create",
      response: { output_modalities: ["text"] },
    });
    emit("response.done", {
      response: {
        status: "completed",
        output: [
          {
            type: "message",
            id: "draft",
            content: [{ type: "output_text", text: "Sample Attar is 85 AED. Shall I add it?" }],
          },
        ],
      },
    });
    expect(channel.send).toHaveBeenCalledWith(
      expect.stringContaining("An approved historical scene."),
    );
    expect(channel.send).not.toHaveBeenCalledWith(expect.stringContaining("85 AED"));
    emit("output_audio_buffer.started");
    expect(ptt.phase()).toBe("speaking");
    emit("response.done", { response: { status: "incomplete" } });
    emit("output_audio_buffer.stopped");
    expect(ptt.phase()).toBe("ready");
    emit("input_audio_buffer.committed", { item_id: "trial" });
    emit("conversation.item.input_audio_transcription.completed", {
      item_id: "trial",
      transcript: "Notify the maker",
    });
    await vi.waitFor(() =>
      expect(channel.send).toHaveBeenCalledWith(expect.stringContaining("Trial request sent")),
    );
    const picks = {
      name: "show",
      call_id: "cards",
      arguments: JSON.stringify({ view: "picks", ids: ["a"] }),
    };
    emit("response.function_call_arguments.done", picks);
    expect(onTool).toHaveBeenCalledWith(
      { name: "show", arguments: { view: "picks", ids: ["a"] } },
      expect.anything(),
    );
    emit("response.output_item.done", { item: { type: "function_call", ...picks } });
    emit("response.function_call_arguments.done", {
      name: "show",
      call_id: "basket",
      arguments: JSON.stringify({ view: "basket" }),
    });
    call.finish("Have you paid and collected everything?");
    expect(channel.send).toHaveBeenCalledWith(
      expect.stringContaining("Have you paid and collected everything?"),
    );
    emit("response.function_call_arguments.done", { ...face, call_id: "late" });
    expect(onTool).toHaveBeenCalledTimes(2);
    expect(onFailure).not.toHaveBeenCalled();
  } finally {
    call.close();
  }
});
