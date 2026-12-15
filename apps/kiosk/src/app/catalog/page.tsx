import { ProductImage } from "@shada/ui";
import { PhotoByline } from "@/components/PhotoByline";
import { translate } from "@/i18n";
import { formatAed } from "@/lib/price";
import { publishedProducts } from "@/lib/server/products";

export default async function Catalog({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const ar = (await searchParams).lang === "ar";
  const lang = ar ? "ar" : "en";
  const products = await publishedProducts(lang);
  return (
    <main lang={lang} dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-4xl px-5 py-8">
      <header className="flex items-center justify-between gap-4 border-b border-gold pb-4 text-bronze-ink">
        <h1 className="type-h2">{ar ? "منتجات شذى" : "Explore Shada"}</h1>
        <a
          className="underline underline-offset-4"
          href={ar ? "?lang=en" : "?lang=ar"}
          lang={ar ? "en" : "ar"}
        >
          {ar ? "English" : "العربية"}
        </a>
      </header>
      <ul className="grid gap-x-8 md:grid-cols-2">
        {products.map((p) => (
          <li key={p.id} className="space-y-3 border-b border-line py-6">
            <div className="flex items-center gap-4">
              <div className="w-28 shrink-0">
                <ProductImage src={p.image_url ?? undefined} alt={p.name} />
              </div>
              <div>
                <h2 className="type-h2">{p.name}</h2>
                <p className="text-ink-muted">{p.maker_name}</p>
                <p className="type-body-strong text-bronze-ink">
                  {translate(lang, "price.aed", { amount: formatAed(p.price_aed, lang) })}
                </p>
                {!p.in_stock && <p>{ar ? "غير متوفر" : "Out of stock"}</p>}
              </div>
            </div>
            <p>{p.description || p.short_description}</p>
            {p.story && p.story !== p.description && <p>{p.story}</p>}
            {p.image_url && (
              <PhotoByline credit={p} maker={p.maker_name ?? ""} lang={lang} linked />
            )}
          </li>
        ))}
      </ul>
      {!products.length && <p>{ar ? "لا توجد منتجات حالياً." : "No products available yet."}</p>}
    </main>
  );
}
