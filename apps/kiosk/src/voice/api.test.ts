import { afterEach, expect, it, vi } from "vitest";
import { voiceApi } from "./api";
afterEach(() => vi.unstubAllGlobals());

it("retries a temporary session failure once without reloading", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(Response.json({ value: "fixture", expiresAt: 123, maxSeconds: 120 }));
  vi.stubGlobal("fetch", fetch);
  await expect(voiceApi.session({}, new AbortController().signal)).resolves.toMatchObject({
    value: "fixture",
  });
  expect(fetch).toHaveBeenCalledTimes(2);
});
it("respects disabled voice without retrying", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        { error: { code: "voice_disabled", message: "off", request_id: "test" } },
        { status: 503 },
      ),
    );
  vi.stubGlobal("fetch", fetch);
  await expect(voiceApi.session({}, new AbortController().signal)).rejects.toMatchObject({
    code: "voice_disabled",
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});
