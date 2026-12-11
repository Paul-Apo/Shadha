import jsQR from "jsqr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { qrPath, shortUrl } from "./RecapQr";

const URL_ = "https://kiosk.example.com/r/abababababababababababababababab";

/** Rasterises the same modules the SVG draws, with a quiet zone, and decodes them. */
function decode(text: string): string | undefined {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const scale = 6;
  const quiet = 4;
  const side = (modules.size + quiet * 2) * scale;
  const px = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - quiet;
      const my = Math.floor(y / scale) - quiet;
      const dark =
        mx >= 0 && my >= 0 && mx < modules.size && my < modules.size && modules.get(my, mx);
      if (dark) px.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    }
  }
  return jsQR(px, side, side)?.data;
}

describe("RecapQr", () => {
  it("encodes the recap URL at error correction M", () => {
    expect(QRCode.create(URL_, { errorCorrectionLevel: "M" }).errorCorrectionLevel.bit).toBe(0);
    expect(decode(URL_)).toBe(URL_);
  });

  it("draws one path module by module", () => {
    const { path, size } = qrPath(URL_);
    expect(size).toBeGreaterThan(20);
    expect(path.startsWith("M0 0h1v1h-1z")).toBe(true);
  });

  it("prints the address without its scheme", () => {
    expect(shortUrl(URL_)).toBe("kiosk.example.com/r/abababababababababababababababab");
  });
});
