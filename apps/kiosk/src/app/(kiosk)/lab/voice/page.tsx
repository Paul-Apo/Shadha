import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { canOpenLab } from "@/lib/server/lab-access";
import { VoiceLab } from "./VoiceLab";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Voice lab", robots: { index: false, follow: false } };

/** Checks every layer of the voice pipeline live, with a plain fix for each failure. */
export default async function VoiceLabPage() {
  if (!(await canOpenLab())) notFound();
  return (
    <main
      data-preset="desktop"
      className="min-h-screen bg-canvas p-8 text-ink"
      data-testid="voice-lab"
    >
      <h1 className="mb-1 type-h2">Voice diagnostics</h1>
      <p className="mb-4 max-w-180 type-body text-ink-muted">
        Runs each step of the voice pipeline in order. The run asks for the microphone and has the
        camel say one short sentence, so it uses a few seconds of OpenAI voice time.
      </p>
      <VoiceLab />
    </main>
  );
}
