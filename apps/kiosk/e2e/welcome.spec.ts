import { expect, test } from "@playwright/test";
import { kiosk } from "./kiosk";

test("a silent attract screen starts one spoken welcome and shows the maker picks", async ({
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
  await expect(page.getByTestId("highlights").getByRole("button")).toHaveCount(2);
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0]).toContain("Sample Maker A");
  expect(requests[0]).toContain("attar");
});
