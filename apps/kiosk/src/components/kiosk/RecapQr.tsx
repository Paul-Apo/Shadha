"use client";

import { QrFrame } from "@shada/ui";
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
 * The recap QR for the handoff slip: near-black on paper with a full quiet zone, so phone
 * cameras read it under stall lighting. The caption is always bilingual.
 */
export function RecapQr({
  url,
  size = 320,
  caption,
}: {
  url: string;
  size?: number;
  caption?: string;
}) {
  const t = useRecapT();
  const qr = useMemo(() => qrPath(url), [url]);
  const direct = url.startsWith("https://wa.me/");
  const quiet = 4;
  const box = qr.size + quiet * 2;
  return (
    <figure data-slot="recap-qr" className="flex flex-col items-center gap-3">
      <QrFrame>
        <svg
          role="img"
          aria-label={caption ?? (direct ? "WhatsApp" : t("qr.label"))}
          data-recap-url={url}
          width={size}
          height={size}
          viewBox={`${-quiet} ${-quiet} ${box} ${box}`}
          shapeRendering="crispEdges"
        >
          <rect x={-quiet} y={-quiet} width={box} height={box} className="fill-surface" />
          <path d={qr.path} className="fill-ink" />
        </svg>
      </QrFrame>
      <figcaption className="flex flex-col items-center gap-0.5 text-center">
        {caption ? (
          <span className="type-caption text-ink">{caption}</span>
        ) : direct ? (
          <span className="type-body-strong text-ink">WhatsApp</span>
        ) : (
          <>
            <span lang="en" className="type-body-strong text-ink">
              {recapT("en", "qr.scan")}
            </span>
            <span lang="ar" className="type-body-strong text-ink">
              {recapT("ar", "qr.scan")}
            </span>
            <span dir="ltr" className="pt-1 type-caption break-all text-ink-muted">
              {shortUrl(url)}
            </span>
          </>
        )}
      </figcaption>
    </figure>
  );
}
