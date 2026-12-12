import { expect, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";

/** Screenshots the slip's QR code and decodes it, as a phone camera would. */
export async function decodeSlipQr(page: Page): Promise<string | undefined> {
  const qr = page.locator('[data-slot="recap-qr"] svg');
  await expect(qr).toBeVisible();
  // The slip fades in; read the code once it is drawn at full contrast.
  await qr.evaluate((el) =>
    Promise.all(
      el.ownerDocument
        .getAnimations()
        // Looping animations (the camel, a status dot) never finish.
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const png = PNG.sync.read(await qr.screenshot());
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
}
