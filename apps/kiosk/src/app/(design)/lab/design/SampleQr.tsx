import QRCode from "qrcode";

/** A real QR code for a SAMPLE recap link, drawn in the ink colour. */
export function SampleQr({ value, size = "kiosk" }: { value: string; size?: "kiosk" | "phone" }) {
  const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
  const count = qr.modules.size;
  const cells: string[] = [];
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.modules.get(row, col)) cells.push(`M${col} ${row}h1v1h-1z`);
    }
  }
  return (
    <svg
      viewBox={`-2 -2 ${count + 4} ${count + 4}`}
      role="img"
      aria-label="QR code"
      shapeRendering="crispEdges"
      className={size === "kiosk" ? "size-30 text-ink" : "size-16 text-ink"}
    >
      <path d={cells.join("")} fill="currentColor" />
    </svg>
  );
}
