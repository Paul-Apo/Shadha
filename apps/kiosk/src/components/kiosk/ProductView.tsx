"use client";

import { guidePick, type ProductDetail as Product } from "@shada/shared";
import { Button, Eyebrow, ProductDetail, Skeleton } from "@shada/ui";
import { useEffect, useRef, type ReactNode } from "react";
import { useT } from "@/i18n/use-t";
import type { ProductOrigin } from "@/lib/store";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { AddToBasketButton } from "./AddToBasketButton";
import { AskTheMaker } from "./AskTheMaker";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { MeetTheMaker } from "./MeetTheMaker";
import { PhotoByline } from "../PhotoByline";
import { productImage } from "./ProductImage";
import { useProduct } from "./use-product";
import { VisitLayout } from "./VisitLayout";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5 hairline-t border-line pt-4">
      <Eyebrow>{title}</Eyebrow>
      <div className="type-body text-ink">{children}</div>
    </section>
  );
}

function BackArrow() {
  return (
    <svg data-testid="back-arrow" viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Every field shown comes straight from the approved catalog; empty fields are left out. */
function Detail({ product }: { product: Product }) {
  const t = useT();
  const language = useKioskStore((s) => s.language);
  const guide = useVoiceGuide();
  const { visit, store } = useKiosk();
  const trial = useKioskStore((s) => s.trials[product.id]);
  async function requestTrial() {
    const sent = await visit.requestTrial(product.id);
    const state = store.getState();
    if (
      state.view.name === "product" &&
      state.view.productId === product.id &&
      state.trials[product.id] &&
      guide?.status === "connected"
    ) {
      guide.announce(t(sent ? "trial.sent" : "trial.failed"), false);
    }
  }
  const story = guidePick(
    { ...product, short_description: product.description, maker_name: product.maker.display_name },
    language,
  );
  const other = language === "ar" ? "en" : "ar";
  const details = [
    product.scent_notes.length > 0
      ? { label: t("product.notes"), value: product.scent_notes.join(" · ") }
      : null,
    product.strength
      ? { label: t("product.strength"), value: t(`strength.${product.strength}`) }
      : null,
    product.size_label ? { label: t("product.size"), value: product.size_label } : null,
  ].filter((row): row is { label: string; value: string } => row !== null);

  return (
    <ProductDetail
      lang={language}
      name={product.names[language]}
      altName={
        product.names[other] && product.names[other] !== product.names[language]
          ? { text: product.names[other], lang: other }
          : undefined
      }
      category={t(`category.${product.category}`)}
      price={product.price_aed}
      description={product.description}
      details={details}
      image={productImage(product)}
      badge={
        product.is_sample ? t(product.image_url ? "photo.illustrative" : "stamp.sample") : undefined
      }
      maker={
        <>
          {product.image_url && (
            <PhotoByline credit={product} maker={product.maker.display_name} lang={language} />
          )}
          <MeetTheMaker makerId={product.maker.id} summary={{ name: product.maker.display_name }} />
        </>
      }
      actions={
        <>
          {product.in_stock ? (
            <AddToBasketButton productId={product.id} inStock />
          ) : (
            <p className="type-body text-ink-muted">{t("product.outOfStock")}</p>
          )}
          {product.in_stock && (
            <Button
              variant="secondary"
              disabled={trial === "sent" || trial === "sending"}
              onClick={() => void requestTrial()}
            >
              {t(
                trial === "sent"
                  ? "trial.requested"
                  : trial === "sending"
                    ? "trial.sending"
                    : "trial.try",
              )}
            </Button>
          )}
          {story && guide && guide.status !== "text" ? (
            <Button variant="secondary" onClick={() => guide.announce(story, false, product.id)}>
              {t("product.hearStory")}
            </Button>
          ) : null}
          {(trial === "sent" || trial === "failed") && (
            <p className="w-full type-body-strong text-bronze-ink" role="status">
              {t(trial === "sent" ? "trial.sent" : "trial.failed")}
            </p>
          )}
        </>
      }
    >
      {product.story ? (
        <Section title={t("product.story")}>
          <p className="whitespace-pre-line">{product.story}</p>
        </Section>
      ) : null}
      {product.how_to_use ? (
        <Section title={t("product.howToUse")}>{product.how_to_use}</Section>
      ) : null}
      {product.faq.length > 0 ? (
        <Section title={t("product.faq")}>
          <dl className="flex flex-col gap-3">
            {product.faq.map((f) => (
              <div key={f.id}>
                <dt className="type-body-strong text-ink">{f.question}</dt>
                <dd className="type-body text-ink-muted">{f.answer}</dd>
              </div>
            ))}
          </dl>
        </Section>
      ) : null}
    </ProductDetail>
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
      <Button
        variant="ghost"
        className="self-start"
        icon={<BackArrow />}
        onClick={() => store.getState().setView(from)}
      >
        {t("product.back")}
      </Button>
      {load.status === "loading" ? (
        <div aria-hidden="true" className="grid grid-cols-[4fr_6fr] gap-12">
          <Skeleton shape="card" />
          <div className="flex flex-col gap-4">
            <Skeleton shape="line" />
            <Skeleton shape="block" />
          </div>
        </div>
      ) : load.status === "error" ? (
        <AskTheMaker onRetry={load.retry} />
      ) : (
        <Detail product={load.product} />
      )}
    </VisitLayout>
  );
}
