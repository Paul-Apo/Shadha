import type { RecapMaker, RecapProduct, RecapResponse } from "@shada/shared";
import { ProductImage } from "@shada/ui";
import { PhotoByline } from "../PhotoByline";
import { textDirection } from "@/lib/text-direction";
import { translate } from "@/i18n";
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
    <span className="inline-block border border-bronze-ink px-2 type-caption text-bronze-ink uppercase">
      {recapT(lang, "sample")}
    </span>
  );
}

function ProductCard({
  product,
  lang,
  maker,
}: {
  maker: string;
  product: RecapProduct;
  lang: Locale;
}) {
  return (
    <article className="border border-line bg-surface p-2 rounded-[12px]">
      <div className="mb-3 mx-auto max-w-64">
        <ProductImage
          src={product.imageUrl ?? undefined}
          alt={product.name}
          badge={
            product.imageUrl && product.isSample ? translate(lang, "photo.illustrative") : undefined
          }
        />
        {product.imageUrl && <PhotoByline credit={product} maker={maker} lang={lang} linked />}
      </div>
      <div className="flex items-start justify-between gap-1">
        <h3 className="type-h2">{product.name}</h3>
        {product.isSample ? <Stamp lang={lang} /> : null}
      </div>
      <p className="mt-1 type-body-strong text-bronze-ink">
        {recapT(lang, "price", { amount: product.priceAed })}
        {product.orderedQuantity > 0 ? (
          <span className="ms-3 type-caption font-normal text-ink-muted">
            {recapT(lang, "product.ordered", { count: product.orderedQuantity })}
          </span>
        ) : null}
      </p>
      {product.howToUse ? (
        <>
          <h4 className="mt-3 type-caption text-ink-muted uppercase">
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
  products,
  base,
  lang,
  reorderBase,
}: {
  maker: RecapMaker;
  products: RecapProduct[];
  base: string;
  lang: Locale;
  reorderBase: string;
}) {
  const reorder = maker.reorderLinks[0];
  const action = (type: "instagram" | "vcard") =>
    base + "/" + type + "/" + maker.id + "?lang=" + lang;
  const list = new Intl.ListFormat(lang);

  return (
    <article className="border border-line bg-surface p-2 rounded-[12px]">
      <div className="flex items-start justify-between gap-1">
        {maker.photoUrl ? (
          <>
            {/* The public storage URL is supplied by the maker. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={maker.photoUrl}
              alt=""
              width={72}
              height={72}
              referrerPolicy="no-referrer"
              className="size-9 object-cover rounded-full"
            />
          </>
        ) : null}
        <h3 className="type-h2">{recapT(lang, "maker.meet", { name: maker.displayName })}</h3>
        {maker.isSample ? <Stamp lang={lang} /> : null}
      </div>
      {maker.bio ? <p className="mt-2">{maker.bio}</p> : null}
      {maker.categories?.length ? (
        <p className="mt-2">
          <strong>{recapT(lang, "maker.makes")}</strong> ·{" "}
          {list.format(maker.categories.map((c) => translate(lang, `category.${c}`)))}
        </p>
      ) : null}
      {maker.story ? <p className="mt-2">{maker.story}</p> : null}
      {products.length > 0 && (
        <>
          <h4 className="type-h3 mt-3">{recapT(lang, "maker.visit")}</h4>
          <ul>
            {products.map((p) => (
              <li key={p.id}>
                {p.name}
                {p.orderedQuantity > 0 &&
                  " · " + recapT(lang, "product.ordered", { count: p.orderedQuantity })}
              </li>
            ))}
          </ul>
        </>
      )}
      {maker.contacts.length > 0 ? (
        <>
          <h4 className="type-h3 mt-3">{recapT(lang, "maker.reorder")}</h4>
          <ol className="list-decimal ps-3">
            {(["maker.step1", "maker.step2", "maker.step3"] as const).map((step) => (
              <li key={step}>{recapT(lang, step)}</li>
            ))}
          </ol>
          <a
            className="inline-flex items-center min-h-6 underline text-bronze-ink"
            href={action("vcard")}
            rel="noreferrer nofollow"
          >
            {recapT(lang, "maker.save", { name: maker.displayName })}
          </a>
          <h4 className="mt-3 type-caption text-ink-muted uppercase">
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
                  <span className="type-body-strong">
                    <bdi>{c.label || recapT(lang, `channel.${c.channel}`)}</bdi>:{" "}
                  </span>
                  {href ? (
                    <a
                      href={c.channel === "instagram" ? action("instagram") : href}
                      rel="noopener noreferrer nofollow"
                      className="underline"
                      dir={c.channel === "instagram" ? undefined : "ltr"}
                    >
                      {c.channel === "instagram"
                        ? recapT(lang, "maker.follow") + " · " + c.value
                        : c.value}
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
          aria-label={recapT(lang, "maker.orderAgain") + " · " + maker.displayName}
          href={`${reorderBase}${reorder.path}`}
          rel="noopener noreferrer nofollow"
          className="mt-4 flex min-h-7 items-center justify-center rounded-full bg-bronze-ink px-2 text-center type-body-strong text-on-bronze"
        >
          {recapT(lang, "maker.orderAgain")} · {maker.displayName}
        </a>
      ) : maker.contacts.length === 0 ? (
        <p className="mt-3 text-ink-muted">{recapT(lang, "maker.noReorder")}</p>
      ) : null}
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
      <main className="mx-auto max-w-[600px] px-2 pb-10">
        <p className="border-b border-line py-2 text-center type-caption text-ink-muted">
          {recapT(lang, "issue", { date: issueDate(recap.visitDate, lang) })}
        </p>
        <h1 className="mt-5 type-h1">
          {first
            ? recapT(lang, "headline.product", { product: first })
            : recapT(lang, "headline.none")}
        </h1>
        <p className="mt-3 type-body text-ink-muted">{recapT(lang, "standfirst")}</p>

        {recap.products.length > 0 ? (
          <section aria-labelledby="recap-products" className="mt-4">
            <h2 id="recap-products" className="border-b border-line py-1 type-h2">
              {recapT(lang, "products.title")}
            </h2>
            <div className="mt-4 space-y-2">
              {recap.products.map((p) => (
                <ProductCard
                  maker={recap.makers.find((m) => m.id === p.makerId)?.displayName ?? ""}
                  key={p.id}
                  product={p}
                  lang={lang}
                />
              ))}
            </div>
          </section>
        ) : null}

        {stories.length > 0 ? (
          <section aria-labelledby="recap-stories" className="mt-4">
            <h2 id="recap-stories" className="border-b border-line py-1 type-h2">
              {recapT(lang, "stories.title")}
            </h2>
            {stories.map((p) => (
              <figure key={p.id} className="mt-4 border-s-4 border-gold ps-4">
                <blockquote>{p.story}</blockquote>
                <figcaption className="mt-1 type-caption text-ink-muted">— {p.name}</figcaption>
              </figure>
            ))}
          </section>
        ) : null}

        {recap.makers.length > 0 ? (
          <section aria-labelledby="recap-makers" className="mt-4">
            <h2 id="recap-makers" className="border-b border-line py-1 type-h2">
              {recapT(lang, "makers.title")}
            </h2>
            <div className="mt-4 space-y-2">
              {recap.makers.map((m) => (
                <MakerCard
                  products={recap.products.filter((p) => p.makerId === m.id)}
                  base={reorderBase + path}
                  key={m.id}
                  maker={m}
                  lang={lang}
                  reorderBase={reorderBase}
                />
              ))}
            </div>
          </section>
        ) : null}

        <p className="mt-10 border-t border-line pt-3 type-caption text-ink-muted">
          {recapT(lang, "footer")}{" "}
          <a className="underline" href={"/credits?lang=" + lang}>
            {lang === "ar" ? "مصادر الصور" : "Photo credits"}
          </a>
        </p>
      </main>
    </>
  );
}
