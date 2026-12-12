import { Divider, Eyebrow } from "@shada/ui";
import type { ReactNode } from "react";

export function Section({
  id,
  eyebrow,
  title,
  note,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="type-h1 text-ink">{title}</h2>
        {note && <p className="max-w-200 type-body text-ink-muted">{note}</p>}
      </div>
      <Divider draw />
      {children}
    </section>
  );
}

export function Specimen({
  name,
  children,
  wide,
}: {
  name: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <figure className={wide ? "col-span-full flex flex-col gap-3" : "flex flex-col gap-3"}>
      <figcaption lang="en" dir="ltr" data-preset="desktop" className="type-label text-ink-muted">
        {name}
      </figcaption>
      {children}
    </figure>
  );
}
