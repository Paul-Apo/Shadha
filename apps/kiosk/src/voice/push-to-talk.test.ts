import { describe, expect, it } from "vitest";
import { createPushToTalk, MIN_AUDIO_MS } from "./push-to-talk";

describe("push to talk", () => {
  it("starts listening only after connect and commits only after all inputs release", () => {
    let time = 0;
    const ptt = createPushToTalk(() => time);
    ptt.press("key");
    ptt.sync(false);
    expect(ptt.phase()).toBe("ready");
    ptt.sync(true);
    expect(ptt.phase()).toBe("listening");
    ptt.press("pointer");
    time += MIN_AUDIO_MS;
    ptt.release("key");
    expect(ptt.sync(true)).toBeNull();
    ptt.release("pointer");
    expect(ptt.sync(true)).toBe("commit");
    expect(ptt.phase()).toBe("thinking");
    expect(ptt.sync(true)).toBeNull();
  });

  it("drops accidental taps and stays muted while speaking", () => {
    const ptt = createPushToTalk(() => 0);
    ptt.press("touch");
    ptt.sync(true);
    ptt.release("touch");
    expect(ptt.sync(true)).toBe("clear");
    ptt.setPhase("speaking");
    ptt.press("key");
    ptt.sync(true);
    expect(ptt.phase()).toBe("speaking");
    ptt.release("key");
    ptt.setPhase("ready");
    ptt.sync(true);
    expect(ptt.phase()).toBe("ready");
  });
});

describe("minimum hold", () => {
  it("ignores a quick tap under 400 ms and sends a hold of 400 ms", () => {
    let time = 0;
    const ptt = createPushToTalk(() => time);
    expect(MIN_AUDIO_MS).toBe(400);

    ptt.press("touch");
    ptt.sync(true);
    time += 399;
    ptt.release("touch");
    expect(ptt.sync(true)).toBe("clear");
    expect(ptt.phase()).toBe("ready");

    ptt.press("touch");
    ptt.sync(true);
    time += 400;
    ptt.release("touch");
    expect(ptt.sync(true)).toBe("commit");
  });
});
