import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canOpenLab } from "@/lib/server/lab-access";
import { EyesLab } from "./EyesLab";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Eyes lab", robots: { index: false, follow: false } };

/**
 * Tuning for camera presence, with a debug view of the camera. Paired screens only; the kiosk
 * itself never shows the camera.
 */
export default async function EyesLabPage() {
  if (!(await canOpenLab())) notFound();
  return (
    <main
      data-preset="desktop"
      className="min-h-screen bg-canvas p-4 text-ink"
      data-testid="eyes-lab"
    >
      <h1 className="mb-1 type-h2">Eyes lab</h1>
      <p className="mb-3 type-body text-ink-muted">
        For tuning only. The picture stays in this browser tab and is never recorded or sent.
      </p>
      <EyesLab />
    </main>
  );
}
