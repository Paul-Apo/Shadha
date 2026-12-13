import { expect, test } from "@playwright/test";
import { kiosk } from "./kiosk";

test("a silent attract screen asks one playful question and waits for a visitor choice", async ({
  page,
}) => {
  await page.route("**/api/k/realtime/session", (route) =>
    route.fulfill({ json: { value: "fixture", expiresAt: 123, maxSeconds: 120 } }),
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
          if (event.type === "response.create") console.info("welcome-request", data);
        },
      });
      constructor() {
        super();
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
  await expect(page.getByRole("heading", { level: 2 })).toContainText("perfume without alcohol");
  await k.closeChat();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-greeting")));
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toContain("perfume without alcohol");
  expect(requests[1]).toContain("85 AED");
  await page.getByRole("button", { name: "Explore Sample Attar" }).tap();
  await expect(page.getByRole("heading", { name: "Sample Attar", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hear the story" })).toBeVisible();
});
