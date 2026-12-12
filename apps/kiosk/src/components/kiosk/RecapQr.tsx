"use client";

import QRCode from "qrcode";
import { useMemo } from "react";
import { recapT } from "@/i18n/recap";
import { useRecapT } from "@/i18n/use-recap-t";

/** Modules of a QR code (error correction M) as one SVG path, plus its size in modules. */
export function qrPath(text: string): { path: string; size: number } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  let path = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return { path, size: modules.size };
}

/** The address as printed under the code: no scheme, so it is short to read. */
export function shortUrl(url: string): string {
  return url.replace(/^https?:\/\//, "");
}

/**
 * The recap QR for the handoff slip: black on white with a full quiet zone, so
 * phone cameras read it under stall lighting. The caption is always bilingual.
 */
export function RecapQr({ url, size = 360 }: { url: string; size?: number }) {
  const t = useRecapT();
  const qr = useMemo(() => qrPath(url), [url]);
  const direct = url.startsWith("https://wa.me/");
  const quiet = 4;
  const box = qr.size + quiet * 2;
  return (
    <figure data-slot="recap-qr" className="flex flex-col items-center gap-4">
      <svg
        role="img"
        aria-label={direct ? "WhatsApp" : t("qr.label")}
        data-recap-url={url}
        width={size}
        height={size}
        viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
        shapeRendering="crispEdges"
        className="bg-white"
      >
        <rect x={-quiet} y={-quiet} width={box} height={box} fill="#fff" />
        <path d={qr.path} fill="#000" />
      </svg>
      <figcaption className="flex flex-col items-center gap-1 text-center">
        {direct ? (
          <span className="text-lead font-bold">WhatsApp</span>
        ) : (
          <>
            <span lang="en" className="text-lead font-bold">
              {recapT("en", "qr.scan")}
            </span>
            <span lang="ar" className="text-lead font-bold">
              {recapT("ar", "qr.scan")}
            </span>
            <span dir="ltr" className="mt-1 text-[20px] break-all text-faded-ink">
              {shortUrl(url)}
            </span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
