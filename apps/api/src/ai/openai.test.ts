import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { openAi, type VoiceConfig } from "./openai.js";

function config(response: Response | Error) {
  const onUpstreamError = vi.fn();
  const fetch = vi.fn<NonNullable<VoiceConfig["fetch"]>>();
  if (response instanceof Error) fetch.mockRejectedValue(response);
  else fetch.mockResolvedValue(response);
  const voice: VoiceConfig = {
    apiKey: "test-key",
    realtimeModel: "m",
    textModel: "m",
    transcriptionModel: "m",
    voice: "v",
    enabled: true,
    maxSeconds: 300,
    fetch,
    onUpstreamError,
  };
  return { voice, onUpstreamError };
}

const call = (voice: VoiceConfig) =>
  openAi(voice, "responses", {}, z.object({ ok: z.literal(true) }), AbortSignal.timeout(1000));

describe("openAi", () => {
  it("reports OpenAI's status, code and field but never its message", async () => {
    const { voice, onUpstreamError } = config(
      Response.json(
        {
          error: {
            message: "Invalid schema for visitor text 'hello'",
            code: "invalid_function_parameters",
            param: "tools[5].parameters",
          },
        },
        { status: 400 },
      ),
    );
    await expect(call(voice)).rejects.toMatchObject({ status: 502, code: "voice_upstream" });
    expect(onUpstreamError).toHaveBeenCalledWith({
      path: "responses",
      status: 400,
      code: "invalid_function_parameters",
      param: "tools[5].parameters",
    });
    expect(JSON.stringify(onUpstreamError.mock.calls)).not.toContain("hello");
  });

  it("reports a response it cannot read", async () => {
    const { voice, onUpstreamError } = config(Response.json({ ok: false }));
    await expect(call(voice)).rejects.toMatchObject({ status: 502 });
    expect(onUpstreamError).toHaveBeenCalledWith({
      path: "responses",
      status: 200,
      code: "unexpected_response_shape",
    });
  });

  it("reports a network failure by kind only", async () => {
    const { voice, onUpstreamError } = config(new TypeError("fetch failed to 10.0.0.1"));
    await expect(call(voice)).rejects.toMatchObject({ status: 502 });
    expect(onUpstreamError).toHaveBeenCalledWith({ path: "responses", code: "TypeError" });
  });

  it("returns the parsed body on success", async () => {
    const { voice, onUpstreamError } = config(Response.json({ ok: true }));
    await expect(call(voice)).resolves.toEqual({ ok: true });
    expect(onUpstreamError).not.toHaveBeenCalled();
  });
});
