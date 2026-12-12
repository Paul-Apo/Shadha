"use client";
import { useEffect, useEffectEvent, useState } from "react";
import { highlight, welcome, type ProductSummary } from "@shada/shared";
import { Clipping, Price } from "@/components/ui";
import { showPicks } from "@/voice/dispatcher";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { ProductImage } from "./ProductImage";
import { useCatalog } from "./use-catalog";

function Caption({ item }: { item: ProductSummary }) {
  return (
    <Clipping className="flex h-full animate-rise items-center gap-4 p-4">
      <div className="w-28 shrink-0">
        <ProductImage src={item.image_url} category={item.category} alt="" />
      </div>
      <div className="min-w-0 text-start">
        <strong className="block text-lead">{item.name}</strong>
        {item.featured_note && <span className="block text-body">{item.featured_note}</span>}
        <Price amount={item.price_aed} className="text-body" />
      </div>
    </Clipping>
  );
}

export function Showcase() {
  const catalog = useCatalog();
  const [at, setAt] = useState(0);
  const picks =
    catalog.status === "ready" ? catalog.items.filter((p) => p.featured && p.in_stock) : [];
  useEffect(() => {
    if (picks.length < 2) return;
    const timer = setInterval(() => setAt((n) => n + 1), 7000);
    return () => clearInterval(timer);
  }, [picks.length]);
  const item = picks.length ? picks[at % picks.length] : undefined;
  return item ? (
    <div data-testid="showcase" className="w-full max-w-xl">
      <Caption key={item.id} item={item} />
    </div>
  ) : null;
}

export function Highlights() {
  const { store } = useKiosk();
  const catalog = useCatalog();
  const guide = useVoiceGuide();
  const { language, hostStep, hostStopped, picks, basketOpen, view } = useKioskStore((s) => s);
  const items = catalog.status === "ready" ? catalog.items : null;
  const phase = guide?.phase;
  const active = view.name === "conversation" && !view.suggestion && !basketOpen && !hostStopped;
  const announce = useEffectEvent((step: number) => {
    if (!items || store.getState().hostStopped) return;
    const line = step === 0 ? welcome(items, language) : highlight(items, language, step - 1);
    if (!line) return;
    if (!showPicks(store, line.ids, step)) return;
    guide?.announce(line.reply, step === 0);
  });
  useEffect(() => {
    if (!active || !items?.length) return;
    if (hostStep < 0) {
      if (store.getState().hostStep < 0) announce(0);
      return;
    }
    if (hostStep >= 2 || guide?.status === "connecting" || (phase && phase !== "ready")) return;
    const timer = setTimeout(() => announce(hostStep + 1), 10000);
    return () => clearTimeout(timer);
  }, [active, hostStep, items, phase, guide?.status, store]);
  useEffect(() => {
    const stop = () => store.setState({ hostStopped: true });
    if (guide?.phase === "listening") stop();
    const events = ["pointerdown", "keydown", "wheel"];
    events.forEach((e) => window.addEventListener(e, stop, true));
    return () => events.forEach((e) => window.removeEventListener(e, stop, true));
  }, [store, guide?.phase]);
  const line = items && hostStep > 0 ? highlight(items, language, hostStep - 1) : null;
  if (!items || !picks.length) return null;
  return (
    <div data-testid="highlights">
      {line && !hostStopped && (
        <p aria-live="polite" className="mb-3 text-lead">
          {line.reply}
        </p>
      )}
      <div className="grid grid-cols-2 gap-4">
        {picks.map((id) => {
          const item = items.find((p) => p.id === id && p.in_stock);
          return item ? (
            <button
              key={id}
              type="button"
              onClick={() =>
                store
                  .getState()
                  .setView({ name: "product", productId: id, from: { name: "conversation" } })
              }
            >
              <Caption item={item} />
            </button>
          ) : null;
        })}
      </div>
    </div>
  );
}
