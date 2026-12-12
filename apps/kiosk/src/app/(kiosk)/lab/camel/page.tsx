import { CAMEL_PARTS, CamelArt } from "@shada/camel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Divider, cx } from "@shada/ui";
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
    <figure className={cx("relative flex flex-col overflow-hidden rounded-card", className)}>
      <figcaption className="layer-raised relative px-3 pt-2 type-label opacity-80">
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
    <main
      data-preset="desktop"
      className="min-h-screen bg-canvas p-4 text-ink"
      data-testid="camel-lab"
    >
      <h1 className="mb-3 type-h2">Camel lab</h1>
      <CamelLab />
      <h2 className="mt-6 mb-3 type-h2">Artwork</h2>
      <div className="grid grid-cols-[2fr_1fr_1fr] gap-3">
        <Panel
          label="Kiosk size, canvas"
          className="row-span-2 h-130 bg-canvas hairline border-line"
        >
          <CamelArt idPrefix="lg-" title="The camel guide" className="relative h-120 w-auto" />
        </Panel>
        <Panel label="Dark" className="h-63.5 bg-ink text-on-bronze">
          <CamelArt idPrefix="dk-" className="h-55 w-auto" />
        </Panel>
        <Panel label="Sand" className="h-63.5 bg-sunken">
          <CamelArt idPrefix="sd-" className="h-55 w-auto" />
        </Panel>
        <Panel label="Small sizes" className="h-63.5 bg-surface hairline border-line">
          <div className="relative flex items-end gap-4 pb-3">
            <CamelArt idPrefix="s1-" className="h-25 w-auto" />
            <CamelArt idPrefix="s2-" className="h-15 w-auto" />
            <CamelArt idPrefix="s3-" className="h-8 w-auto" />
          </div>
        </Panel>
        <Panel label="Parts" className="h-63.5 bg-surface p-0 hairline border-line">
          <ul className="absolute inset-x-3 top-0 columns-2 type-caption" data-testid="camel-parts">
            {CAMEL_PARTS.map((part) => (
              <li key={part}>
                <code>{part}</code>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Divider variant="mashrabiya" className="mt-4" />
    </main>
  );
}
