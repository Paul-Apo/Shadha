"use client";

import { guidePick, type ProductDetail } from "@shada/shared";
import { useEffect, useRef, type ReactNode } from "react";
import { Button, Clipping, Price, Rule, SampleStamp } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import type { ProductOrigin } from "@/lib/store";
import { AddToBasketButton } from "./AddToBasketButton";
import { AskTheMaker } from "./AskTheMaker";
import { MeetTheMaker } from "./MeetTheMaker";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { ProductImage } from "./ProductImage";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { useProduct } from "./use-product";
import { VisitLayout } from "./VisitLayout";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="font-headline text-lead font-bold">{title}</h4>
      <div className="text-body">{children}</div>
    </section>
  );
}

/** Every field shown comes straight from the approved catalog; empty fields are left out. */
function ProductClippingDetail({ product }: { product: ProductDetail }) {
  const t = useT();
  const language = useKioskStore((s) => s.language);
  const guide = useVoiceGuide();
  const story = guidePick(
    { ...product, short_description: product.description, maker_name: product.maker.display_name },
    language,
  );
  const other = language === "ar" ? "en" : "ar";
  return (
    <Clipping className="grid animate-rise grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10">
      <div className="flex flex-col gap-6">
        <div className="relative">
          <ProductImage src={product.image_url} category={product.category} alt={product.name} />
          {product.is_sample ? <SampleStamp className="absolute end-4 top-4" /> : null}
        </div>
        {story && guide && guide.status !== "text" && (
          <Button variant="secondary" onClick={() => guide.announce(story, false)}>
            {language === "ar" ? "اسمع الحكاية" : "Hear the story"}
          </Button>
        )}
        <Price amount={product.price_aed} className="text-h2" />
        {product.in_stock ? (
          <AddToBasketButton productId={product.id} inStock size="large" />
        ) : (
          <p className="text-lead text-faded-ink">{t("product.outOfStock")}</p>
        )}
      </div>

      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          {/* Both scripts, the visit's language first. */}
          <h2 lang={language} className="text-h1 font-bold">
            {product.names[language]}
          </h2>
          <p lang={other} className="text-h3 text-faded-ink">
            {product.names[other]}
          </p>
          <p className="text-lead text-faded-ink">
            {t(`category.${product.category}`)} ·{" "}
            {t("product.madeBy", { maker: product.maker.display_name })}
          </p>
          <MeetTheMaker makerId={product.maker.id} />
        </header>
        <Rule />
        {product.story ? <Section title={t("product.story")}>{product.story}</Section> : null}
        {product.description ? (
          <Section title={t("product.description")}>{product.description}</Section>
        ) : null}
        {product.how_to_use ? (
          <Section title={t("product.howToUse")}>{product.how_to_use}</Section>
        ) : null}
        <div className="grid grid-cols-3 gap-6">
          {product.scent_notes.length > 0 ? (
            <Section title={t("product.notes")}>{product.scent_notes.join(" · ")}</Section>
          ) : null}
          {product.strength ? (
            <Section title={t("product.strength")}>{t(`strength.${product.strength}`)}</Section>
          ) : null}
          {product.size_label ? (
            <Section title={t("product.size")}>
              <bdi>{product.size_label}</bdi>
            </Section>
          ) : null}
        </div>

        {product.faq.length > 0 ? (
          <Section title={t("product.faq")}>
            <dl className="flex flex-col gap-4">
              {product.faq.map((f) => (
                <div key={f.id}>
                  <dt className="font-bold">{f.question}</dt>
                  <dd className="text-faded-ink">{f.answer}</dd>
                </div>
              ))}
            </dl>
          </Section>
        ) : null}
      </div>
    </Clipping>
  );
}

/** The product page. Opening it records one anonymous product_viewed. */
export function ProductView({ productId, from }: { productId: string; from: ProductOrigin }) {
  const { store, visit } = useKiosk();
  const load = useProduct(productId);
  const t = useT();
  const tracked = useRef<string | null>(null);

  useEffect(() => {
    // The ref keeps React's development double-run from counting a view twice.
    if (tracked.current === productId) return;
    tracked.current = productId;
    void visit.track("product_viewed", productId);
  }, [productId, visit]);

  return (
    <VisitLayout stage="narrow">
      <div className="flex flex-col gap-8">
        <Button
          variant="quiet"
          className="self-start"
          onClick={() => store.getState().setView(from)}
        >
          <span aria-hidden="true" className="inline-block rtl:rotate-180">
            ←
          </span>
          {t("product.back")}
        </Button>
        {load.status === "loading" ? (
          <Clipping aria-hidden="true" className="grid h-[640px] grid-cols-[5fr_7fr] gap-10">
            <div className="animate-shimmer bg-dune-sand/50" />
            <div className="flex flex-col gap-6">
              <div className="h-16 w-3/4 animate-shimmer bg-faded-ink/20" />
              <div className="h-10 w-1/2 animate-shimmer bg-faded-ink/15" />
              <div className="h-40 w-full animate-shimmer bg-faded-ink/10" />
            </div>
          </Clipping>
        ) : load.status === "error" ? (
          <AskTheMaker onRetry={load.retry} />
        ) : (
          <ProductClippingDetail product={load.product} />
        )}
      </div>
    </VisitLayout>
  );
}
