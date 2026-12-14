import { expect, test } from "@playwright/test";
import { kiosk } from "./kiosk";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/k/realtime/session", (route) =>
    route.fulfill({ json: { value: "fixture", expiresAt: 123, maxSeconds: 120 } }),
  );
  await page.route("**/api/k/realtime/language", (route) =>
    route.fulfill({
      json: {
        instructions: "Use the selected language",
        transcription: { model: "mock", prompt: "fixture" },
      },
    }),
  );
  await page.route("https://api.openai.com/v1/realtime/calls", (route) =>
    route.fulfill({ body: "fixture" }),
  );
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => new MediaStream(),
    });
    class Peer extends EventTarget {
      channel = Object.assign(new EventTarget(), {
        readyState: "open",
        close() {},
        send(data: string) {
          const event = JSON.parse(data);
          console.info("voice-event", event.type);
          if (event.type === "response.create") {
            console.info("welcome-request", data);
            window.dispatchEvent(
              new CustomEvent("voice-test", { detail: { type: "output_audio_buffer.started" } }),
            );
          }
        },
      });
      constructor() {
        super();
        window.addEventListener("voice-test", (event) => {
          this.channel.dispatchEvent(
            new MessageEvent("message", { data: JSON.stringify((event as CustomEvent).detail) }),
          );
        });
        window.addEventListener("finish-greeting", () => {
          this.channel.dispatchEvent(
            new MessageEvent("message", {
              data: JSON.stringify({ type: "output_audio_buffer.stopped" }),
            }),
          );
        });
      }
      createDataChannel() {
        return this.channel;
      }
      async createOffer() {
        return { sdp: "fixture" };
      }
      async setLocalDescription() {}
      async setRemoteDescription() {
        this.channel.dispatchEvent(
          new MessageEvent("message", { data: JSON.stringify({ type: "session.created" }) }),
        );
      }
      close() {}
    }
    Object.defineProperty(window, "RTCPeerConnection", { value: Peer });
  });
});

test("a silent attract screen asks one playful question and waits for a visitor choice", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("console", (msg) => {
    if (msg.text().startsWith("welcome-request")) requests.push(msg.text());
  });
  await page.goto("/");
  await expect(page.getByTestId("showcase")).toBeVisible();
  expect(requests).toHaveLength(0);
  await kiosk(page, "en").attract().tap();
  await expect(page.getByTestId("highlights")).toHaveCount(0);
  await expect.poll(() => requests.length).toBe(1);
  const k = kiosk(page, "en");
  await k.openChat();
  expect(requests[0]).toContain(await page.getByRole("heading", { level: 2 }).innerText());
  expect(requests[0]).not.toContain("Sample Attar");
  await k.closeChat();
  await k.button(k.t("suggestion.gift")).tap();
  await k.openChat();
  const pitch = await page.getByRole("heading", { level: 2 }).innerText();
  expect(pitch).toContain("Sample Attar from Sample Maker A");
  await k.closeChat();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-greeting")));
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toContain(pitch);
  expect(requests[1]).toContain("85 AED");
  await page.getByRole("button", { name: "Explore Sample Attar" }).tap();
  await expect(page.getByRole("heading", { name: "Sample Attar", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hear the story" })).toBeVisible();
  await page.getByRole("button", { name: "Interrupt", exact: true }).tap();
  await expect(page.getByRole("button", { name: "Interrupt", exact: true })).toHaveCount(0);
});

test("Space interrupts and a first English turn keeps later Arabic words from switching the display", async ({
  page,
}) => {
  const events: string[] = [];
  page.on("console", (m) => {
    if (m.text().startsWith("voice-event ")) events.push(m.text().slice(12));
  });
  await page.goto("/");
  const k = kiosk(page, "en");
  await k.attract().tap();
  const interrupt = page.getByRole("button", { name: "Interrupt", exact: true });
  await expect(interrupt).toBeVisible();
  await page.keyboard.down("Space");
  await expect(page.getByTestId("mic-level")).toBeVisible();
  await page.waitForTimeout(450);
  await page.keyboard.up("Space");
  await expect.poll(() => events).toContain("input_audio_buffer.commit");
  expect(events).toContain("response.cancel");
  expect(events).toContain("output_audio_buffer.clear");
  await page.evaluate(() => {
    for (const detail of [
      { type: "input_audio_buffer.committed", item_id: "context" },
      {
        type: "conversation.item.input_audio_transcription.completed",
        item_id: "context",
        transcript: "What is oud?",
      },
    ])
      window.dispatchEvent(new CustomEvent("voice-test", { detail }));
  });
  await expect(interrupt).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("I heard:", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Not what I said" })).toHaveCount(0);
  await interrupt.tap();
  await expect.poll(() => events.filter((e) => e === "output_audio_buffer.clear").length).toBe(2);
  await expect(page.getByRole("button", { name: "Hold to talk" })).toBeVisible();
  await page.evaluate(() => {
    for (const detail of [
      { type: "input_audio_buffer.committed", item_id: "mixed" },
      {
        type: "conversation.item.input_audio_transcription.completed",
        item_id: "mixed",
        transcript: "شو هو البخور؟",
      },
    ])
      window.dispatchEvent(new CustomEvent("voice-test", { detail }));
  });
  await expect(interrupt).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("recovers from a failed peer setup and allows another attempt after a disconnect", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("https://api.openai.com/v1/realtime/calls", (route) => {
    attempts++;
    return attempts === 1 ? route.abort("failed") : route.fulfill({ body: "fixture" });
  });
  await page.goto("/");
  await kiosk(page, "en").attract().tap();
  await expect(page.getByRole("button", { name: "Interrupt" })).toBeVisible();
  expect(attempts).toBe(2);
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("voice-test", { detail: { type: "error" } })),
  );
  await expect(page.getByText(/Voice disconnected/)).toBeVisible();
  await page.getByRole("button", { name: "Hold to talk" }).tap();
  await expect.poll(() => attempts).toBe(3);
  await expect(page.getByText(/Voice disconnected/)).toHaveCount(0);
});

test("a first Arabic question updates the active voice session and an explicit request switches it back", async ({
  page,
}) => {
  const updates: string[] = [];
  page.on("console", (m) => {
    if (m.text() === "voice-event session.update") updates.push(m.text());
  });
  await page.goto("/");
  await kiosk(page, "en").attract().tap();
  await page.getByRole("button", { name: "Interrupt" }).tap();
  const say = async (transcript: string) => {
    await page.evaluate((text) => {
      for (const detail of [
        { type: "input_audio_buffer.committed", item_id: text },
        {
          type: "conversation.item.input_audio_transcription.completed",
          item_id: text,
          transcript: text,
        },
      ])
        window.dispatchEvent(new CustomEvent("voice-test", { detail }));
    }, transcript);
    await expect(page.locator("[data-talk]")).toHaveText(/Interrupt|مقاطعة/);
  };
  await say("مرحبا، شو هو البخور؟");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect.poll(() => updates.length).toBe(1);
  await page.locator("[data-talk]").tap();
  await say("How much is this?");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.locator("[data-talk]").tap();
  await say("Switch back to English please");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect.poll(() => updates.length).toBe(2);
});
