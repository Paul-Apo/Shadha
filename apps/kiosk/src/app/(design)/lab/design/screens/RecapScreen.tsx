import { Divider, Eyebrow, MakerCard, Price, ProductCard, dirFor, type Lang } from "@shada/ui";
import { StillLife as SampleArt } from "@/components/kiosk/ProductArt";
import { COPY, MAKER, ORDER } from "../sample-data";

/** The phone recap as a short editorial lookbook, 390 px wide. */
export function RecapScreen({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const total = ORDER.items.reduce((sum, product) => sum + product.price, 0);
  return (
    <div data-preset="phone" lang={lang} dir={dirFor(lang)} className="w-48.75 bg-canvas text-ink">
      <header className="flex flex-col gap-3 px-3 pb-6 pt-8">
        <div className="flex items-center justify-between">
          <Eyebrow>{copy.recapEyebrow}</Eyebrow>
          <span className="type-label text-ink-muted">{copy.sample}</span>
        </div>
        <h1 className="type-display text-ink animate-rise">{copy.recapTitle}</h1>
        <p className="type-caption text-ink-muted">{copy.recapDate}</p>
        <p className="type-body text-ink">{copy.recapLead}</p>
      </header>
      <Divider variant="mashrabiya" />
      <section className="flex flex-col gap-6 px-3 py-6">
        <h2 className="type-h2 text-ink">{copy.recapPieces}</h2>
        {ORDER.items.map((product) => (
          <ProductCard
            key={product.id}
            lang={lang}
            name={product.name[lang]}
            category={product.category[lang]}
            price={product.price}
            maker={MAKER.name[lang]}
            image={{ placeholder: <SampleArt kind={product.art} /> }}
          />
        ))}
        <div className="flex items-baseline justify-between hairline-t border-gold pt-2">
          <span className="type-label text-ink-muted">{copy.total}</span>
          <Price amount={total} lang={lang} />
        </div>
      </section>
      <section className="flex flex-col gap-3 bg-surface px-3 py-6">
        <Eyebrow>{copy.makerLabel}</Eyebrow>
        <MakerCard
          layout="stack"
          size="compact"
          name={MAKER.name[lang]}
          place={MAKER.place[lang]}
          story={MAKER.story[lang]}
          contact={{
            label: copy.reorder,
            value: MAKER.contact.value,
            href: "https://wa.me/971500000000",
          }}
        />
      </section>
      <footer className="flex flex-col gap-3 px-3 py-6">
        <Divider variant="sadu" />
        <p className="type-caption text-center text-ink-muted">{copy.recapFooter}</p>
      </footer>
    </div>
  );
}
