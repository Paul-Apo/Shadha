import { ImageResponse } from "next/og";
import { PALETTE } from "@shada/ui";
export function GET(request: Request) {
  const size = new URL(request.url).pathname.endsWith("/192") ? 192 : 512;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: PALETTE["bronze-ink"],
        color: PALETTE.surface,
        fontSize: size * 0.65,
      }}
    >
      S
    </div>,
    { width: size, height: size },
  );
}
