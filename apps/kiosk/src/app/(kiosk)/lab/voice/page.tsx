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
    <main className="min-h-screen bg-aged-paper p-8 text-ink" data-testid="voice-lab">
      <h1 className="mb-2 font-headline text-h3">Voice diagnostics</h1>
      <p className="mb-6 max-w-3xl text-[20px] opacity-80">
        Runs each step of the voice pipeline in order. The run asks for the microphone and has the
        camel say one short sentence, so it uses a few seconds of OpenAI voice time.
      </p>
      <VoiceLab />
    </main>
  );
}
