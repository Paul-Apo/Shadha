import { expect, test } from "@playwright/test";
import { kiosk, mockGuideOffline } from "./kiosk";

test("visit music starts on tap, can be silenced and stops at reset", async ({ page }) => {
  const k = kiosk(page, "en");
  await mockGuideOffline(page);
  await page.addInitScript(() => {
    const players: AudioContext[] = [];
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        players.push(this);
      }
    };
    Object.assign(window, { musicPlaying: () => players.some((ctx) => ctx.state === "running") });
  });
  const playing = () =>
    page.evaluate(() =>
      (window as unknown as Window & { musicPlaying: () => boolean }).musicPlaying(),
    );
  await page.goto("/");
  await k.attract().waitFor();
  expect(await playing()).toBe(false);
  await k.attract().tap();
  const music = k.button(k.t("music.label"));
  await expect(music).toHaveAttribute("aria-pressed", "true");
  await expect.poll(playing).toBe(true);
  await music.tap();
  await expect(music).toHaveAttribute("aria-pressed", "false");
  await expect.poll(playing).toBe(false);
  await music.tap();
  await expect.poll(playing).toBe(true);
  await k.button(k.t("visit.startOver")).tap();
  await k.expectAttract();
  await expect.poll(playing).toBe(false);
});
