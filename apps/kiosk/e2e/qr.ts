import { expect, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";

/** Screenshots the slip's QR code and decodes it, as a phone camera would. */
export async function decodeSlipQr(page: Page): Promise<string | undefined> {
  const qr = page.locator('[data-slot="recap-qr"] svg');
  await expect(qr).toBeVisible();
  const png = PNG.sync.read(await qr.screenshot());
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
}
