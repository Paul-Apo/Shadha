import { CAMEL_PARTS, CamelArt } from "@shada/camel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PaperGrain, SaduBorder } from "@/components/ui";
import { canOpenLab } from "@/lib/server/lab-access";
import { CamelLab } from "./CamelLab";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Camel lab", robots: { index: false, follow: false } };

function Panel({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <figure className={`relative flex flex-col overflow-hidden rounded-sm ${className}`}>
      <figcaption className="relative z-10 px-6 pt-4 text-[20px] font-semibold uppercase tracking-[0.2em] opacity-70">
        {label}
      </figcaption>
      <div className="relative flex flex-1 items-end justify-center">{children}</div>
    </figure>
  );
}

/** Development view of the camel artwork at kiosk and thumbnail sizes, on light and dark grounds. */
export default async function CamelLabPage() {
  if (!(await canOpenLab())) notFound();
  return (
    <main className="min-h-screen bg-aged-paper p-8 text-ink" data-testid="camel-lab">
      <h1 className="mb-6 font-headline text-h3">Camel lab</h1>
      <CamelLab />
      <h2 className="mb-6 mt-12 font-headline text-h3">Artwork</h2>
      <div className="grid grid-cols-[2fr_1fr_1fr] gap-6">
        <Panel
          label="Kiosk size, newsprint"
          className="row-span-2 h-[1040px] bg-aged-paper ring-1 ring-ink/20"
        >
          <PaperGrain />
          <CamelArt idPrefix="lg-" title="The camel guide" className="relative h-[960px] w-auto" />
        </Panel>
        <Panel label="Dark" className="h-[508px] bg-[#14100d] text-aged-paper">
          <CamelArt idPrefix="dk-" className="h-[440px] w-auto" />
        </Panel>
        <Panel label="Sand" className="h-[508px] bg-[#d8b98a]">
          <CamelArt idPrefix="sd-" className="h-[440px] w-auto" />
        </Panel>
        <Panel label="Small sizes" className="h-[508px] bg-aged-paper ring-1 ring-ink/20">
          <PaperGrain />
          <div className="relative flex items-end gap-8 pb-6">
            <CamelArt idPrefix="s1-" className="h-[200px] w-auto" />
            <CamelArt idPrefix="s2-" className="h-[120px] w-auto" />
            <CamelArt idPrefix="s3-" className="h-[64px] w-auto" />
          </div>
        </Panel>
        <Panel label="Parts" className="h-[508px] bg-aged-paper p-0 ring-1 ring-ink/20">
          <ul
            className="absolute inset-x-6 top-0 columns-2 text-[18px] leading-8"
            data-testid="camel-parts"
          >
            {CAMEL_PARTS.map((part) => (
              <li key={part}>
                <code>{part}</code>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <SaduBorder className="mt-8" />
    </main>
  );
}
