// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { microphoneAllowed } from "./VoiceGuide";

describe("microphoneAllowed", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is false on an insecure page, where browsers hide the microphone", () => {
    vi.stubGlobal("isSecureContext", false);
    expect(microphoneAllowed()).toBe(false);
  });

  it("is true on a secure page with a microphone API", () => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => undefined } });
    expect(microphoneAllowed()).toBe(true);
  });

  it("is false when the browser has no microphone API", () => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", {});
    expect(microphoneAllowed()).toBe(false);
  });
});
