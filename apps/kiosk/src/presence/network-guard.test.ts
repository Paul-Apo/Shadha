import { describe, expect, it, vi } from "vitest";
import { installNetworkGuard, isBlocked } from "./network-guard";

describe("network guard", () => {
  it("blocks MediaPipe's usage logging, and nothing else", () => {
    expect(isBlocked("https://odml.pa.googleapis.com/v1/log")).toBe(true);
    expect(isBlocked(new URL("https://odml.pa.googleapis.com/v1/log?x=1"))).toBe(true);
    expect(isBlocked("/vision/models/blaze_face_short_range.tflite")).toBe(false);
    expect(isBlocked("https://api.openai.com/v1/realtime/calls")).toBe(false);
  });

  it("refuses blocked requests before they are sent, once installed", async () => {
    const sent = vi.fn(async () => new Response("ok"));
    const target = { fetch: sent as typeof fetch };
    installNetworkGuard(target);
    installNetworkGuard(target);
    await expect(
      target.fetch("https://odml.pa.googleapis.com/v1/log", { method: "POST" }),
    ).rejects.toThrow(/Blocked/);
    await target.fetch("/api/k/products");
    expect(sent).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenCalledWith("/api/k/products", undefined);
  });
});
