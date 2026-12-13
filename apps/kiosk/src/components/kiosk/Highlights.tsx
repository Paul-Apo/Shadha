"use client";
import { useEffect, useState } from "react";
import { welcome, type ProductSummary } from "@shada/shared";
import { Eyebrow, cx } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { KioskProductCard } from "./ProductTile";
import { useCatalog } from "./use-catalog";

const SHOWCASE_MS = 7000;

/** What the attract screen shows: the maker's featured pieces, else the first approved ones. */
export function showcaseItems(items: ProductSummary[]): ProductSummary[] {
  const available = items.filter((p) => p.in_stock);
  const featured = available.filter((p) => p.featured);
  return featured.length ? featured : available.slice(0, 4);
}

/** The attract screen's slow, silent turn through the featured pieces: captions only, no audio. */
export function Showcase({ className }: { className?: string }) {
  const catalog = useCatalog();
  const [at, setAt] = useState(0);
  const picks = catalog.status === "ready" ? showcaseItems(catalog.items) : [];
  useEffect(() => {
    if (picks.length < 2) return;
    const timer = setInterval(() => setAt((n) => n + 1), SHOWCASE_MS);
    return () => clearInterval(timer);
  }, [picks.length]);
  const index = picks.length ? at % picks.length : 0;
  const item = picks[index];
  if (!item) return null;
  return (
    <aside data-testid="showcase" className={cx("flex flex-col gap-4", className)}>
      <KioskProductCard key={item.id} product={item} note={null} />
      {picks.length > 1 ? (
        <div aria-hidden="true" className="flex gap-2">
          {picks.map((p, i) => (
            <span
              key={p.id}
              className={cx(
                "h-px w-6 transition motion-slow",
                i === index ? "bg-bronze" : "bg-line",
              )}
            />
          ))}
        </div>
      ) : null}
    </aside>
  );
}

/** Ask once per visit. Only the visitor or an explicit show call brings up products. */
export function Highlights() {
  const { store } = useKiosk();
  const catalog = useCatalog();
  const welcomeIndex = useKioskStore((s) => s.welcomeIndex);
  const guide = useVoiceGuide();
  const t = useT();
  const { language, hostStopped, picks, basketOpen, view } = useKioskStore((s) => s);
  const items = catalog.status === "ready" ? catalog.items : null;
  const active = view.name === "conversation" && !view.suggestion && !basketOpen && !hostStopped;
  useEffect(() => {
    if (!active || store.getState().welcomed) return;
    store.setState({ welcomed: true });
    guide?.announce(welcome(language, welcomeIndex), true);
  }, [active, guide, language, store, welcomeIndex]);
  useEffect(() => {
    const stop = () => store.setState({ hostStopped: true });
    if (guide?.phase === "listening") stop();
    const events = ["pointerdown", "keydown", "wheel"];
    events.forEach((e) => window.addEventListener(e, stop, true));
    return () => events.forEach((e) => window.removeEventListener(e, stop, true));
  }, [store, guide?.phase]);
  if (!items || !picks.length) return null;
  const shown = picks
    .map((id) => items.find((p) => p.id === id && p.in_stock))
    .filter((p): p is ProductSummary => Boolean(p));
  return (
    <section data-testid="highlights" className="flex flex-col gap-4">
      <Eyebrow>{t("conversation.picks")}</Eyebrow>
      <div className="flex flex-col gap-4">
        {shown.map((item) => (
          <KioskProductCard
            key={item.id}
            product={item}
            layout="row"
            onSelect={() =>
              store
                .getState()
                .setView({ name: "product", productId: item.id, from: { name: "conversation" } })
            }
          />
        ))}
      </div>
    </section>
  );
}
