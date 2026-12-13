import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Divider } from "@shada/ui";
import { canOpenLab } from "@/lib/server/lab-access";
import { CamelLab } from "./CamelLab";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Camel lab", robots: { index: false, follow: false } };

/** Development view of the 3D camel, with every emotion, state and trigger. Paired screens only. */
export default async function CamelLabPage() {
  if (!(await canOpenLab())) notFound();
  return (
    <main
      data-preset="desktop"
      className="min-h-screen bg-canvas p-4 text-ink"
      data-testid="camel-lab"
    >
      <h1 className="mb-3 type-h2">Camel lab</h1>
      <CamelLab />
      <Divider variant="mashrabiya" className="mt-4" />
    </main>
  );
}
