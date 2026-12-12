import type { RecapMaker, RecapProduct, RecapResponse } from "@shada/shared";
import { textDirection } from "@/lib/text-direction";
import { recapT } from "@/i18n/recap";
import type { Locale } from "@/lib/locale";
import { RecapMasthead } from "./RecapMasthead";
import { contactHref, excerpt, headlineProduct, issueDate } from "./recap-view";

interface Props {
  recap: RecapResponse;
  lang: Locale;
  /** Public API base for the Order again links, e.g. https://api.example.com */
  reorderBase: string;
  /** This page's path, for the language switch. */
  path: string;
}

function Stamp({ lang }: { lang: Locale }) {
  return (
    <span className="inline-block -rotate-6 border-[3px] border-double border-sadu-red px-2 text-[13px] font-bold tracking-[0.2em] text-sadu-red uppercase">
      {recapT(lang, "sample")}
    </span>
  );
}

function ProductCard({ product, lang }: { product: RecapProduct; lang: Locale }) {
  return (
    <article className="border border-ink/30 bg-aged-paper p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[22px] leading-tight font-bold">{product.name}</h3>
        {product.isSample ? <Stamp lang={lang} /> : null}
      </div>
      <p className="mt-1 text-[20px] font-bold text-sadu-red">
        {recapT(lang, "price", { amount: product.priceAed })}
        {product.orderedQuantity > 0 ? (
          <span className="ms-3 text-[15px] font-normal text-faded-ink">
            {recapT(lang, "product.ordered", { count: product.orderedQuantity })}
          </span>
        ) : null}
      </p>
      {product.howToUse ? (
        <>
          <h4 className="mt-3 text-[15px] font-bold tracking-wide text-faded-ink uppercase">
            {recapT(lang, "product.howToUse")}
          </h4>
          <p>{product.howToUse}</p>
        </>
      ) : null}
      {product.story ? <p className="mt-3 italic">“{excerpt(product.story)}”</p> : null}
    </article>
  );
}

function MakerCard({
  maker,
  lang,
  reorderBase,
}: {
  maker: RecapMaker;
  lang: Locale;
  reorderBase: string;
}) {
  const reorder = maker.reorderLinks[0];
  return (
    <article className="border-2 border-ink bg-aged-paper p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[24px] leading-tight font-bold">{maker.displayName}</h3>
        {maker.isSample ? <Stamp lang={lang} /> : null}
      </div>
      {maker.story ? <p className="mt-2">{maker.story}</p> : null}
      {maker.contacts.length > 0 ? (
        <>
          <h4 className="mt-3 text-[15px] font-bold tracking-wide text-faded-ink uppercase">
            {recapT(lang, "maker.contacts")}
          </h4>
          <ul className="mt-1 space-y-1">
            {maker.contacts.map((c) => {
              const href = contactHref(c);
              return (
                <li
                  key={`${c.channel}-${c.value}`}
                  dir={textDirection(c.label || recapT(lang, `channel.${c.channel}`))}
                  className="rtl:text-right"
                >
                  <span className="font-bold">
                    <bdi>{c.label || recapT(lang, `channel.${c.channel}`)}</bdi>:{" "}
                  </span>
                  {href ? (
                    <a
                      href={href}
                      rel="noopener noreferrer nofollow"
                      className="underline"
                      dir="ltr"
                    >
                      {c.value}
                    </a>
                  ) : (
                    <span dir={c.channel === "pickup_note" ? undefined : "ltr"}>{c.value}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      {reorder ? (
        <a
          href={`${reorderBase}${reorder.path}`}
          rel="noopener noreferrer nofollow"
          className="mt-4 flex min-h-14 items-center justify-center rounded-full bg-sadu-red px-6 text-center text-[20px] font-bold text-aged-paper"
        >
          {recapT(lang, "maker.orderAgain", { name: maker.displayName })}
        </a>
      ) : (
        <p className="mt-3 text-faded-ink">{recapT(lang, "maker.noReorder")}</p>
      )}
    </article>
  );
}

/** "Your Al Dhafra Edition": the visit as a newspaper front page, built from approved data only. */
export function RecapFrontPage({ recap, lang, reorderBase, path }: Props) {
  const first = headlineProduct(recap);
  const stories = recap.products.filter((p) => p.story);
  return (
    <>
      <RecapMasthead lang={lang} path={path} />
      <main className="mx-auto max-w-xl px-4 pb-10">
        <p className="border-b border-ink py-2 text-center text-[14px] text-faded-ink">
          {recapT(lang, "issue", { date: issueDate(recap.visitDate, lang) })}
        </p>
        <h1 className="mt-5 text-[32px] leading-[1.15] font-bold">
          {first
            ? recapT(lang, "headline.product", { product: first })
            : recapT(lang, "headline.none")}
        </h1>
        <p className="mt-3 text-[18px] text-faded-ink">{recapT(lang, "standfirst")}</p>

        {recap.products.length > 0 ? (
          <section aria-labelledby="recap-products" className="mt-8">
            <h2
              id="recap-products"
              className="border-y-[3px] border-double border-ink py-1 text-[22px] font-bold"
            >
              {recapT(lang, "products.title")}
            </h2>
            <div className="mt-4 space-y-4">
              {recap.products.map((p) => (
                <ProductCard key={p.id} product={p} lang={lang} />
              ))}
            </div>
          </section>
        ) : null}

        {stories.length > 0 ? (
          <section aria-labelledby="recap-stories" className="mt-8">
            <h2
              id="recap-stories"
              className="border-y-[3px] border-double border-ink py-1 text-[22px] font-bold"
            >
              {recapT(lang, "stories.title")}
            </h2>
            {stories.map((p) => (
              <figure key={p.id} className="mt-4 border-s-4 border-desert-ochre ps-4">
                <blockquote>{p.story}</blockquote>
                <figcaption className="mt-1 text-[15px] text-faded-ink">— {p.name}</figcaption>
              </figure>
            ))}
          </section>
        ) : null}

        {recap.makers.length > 0 ? (
          <section aria-labelledby="recap-makers" className="mt-8">
            <h2
              id="recap-makers"
              className="border-y-[3px] border-double border-ink py-1 text-[22px] font-bold"
            >
              {recapT(lang, "makers.title")}
            </h2>
            <div className="mt-4 space-y-4">
              {recap.makers.map((m) => (
                <MakerCard key={m.id} maker={m} lang={lang} reorderBase={reorderBase} />
              ))}
            </div>
          </section>
        ) : null}

        <p className="mt-10 border-t border-ink pt-3 text-[14px] text-faded-ink">
          {recapT(lang, "footer")}
        </p>
      </main>
    </>
  );
}
