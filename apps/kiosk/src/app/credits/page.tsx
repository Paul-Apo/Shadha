import { productSummarySchema, type Language } from "@shada/shared";
import { ProductImage } from "@shada/ui";
import { PhotoByline } from "@/components/PhotoByline";
import { translate } from "@/i18n";
import { serverEnv } from "@/lib/server/env";

async function publishedPhotos(lang: Language) {
  const env = serverEnv();
  const res = await fetch(env.API_URL.replace(/\/+$/, "") + "/products?lang=" + lang, {
    headers: { "x-kiosk-token": env.KIOSK_TOKEN },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Photo catalog unavailable");
  return productSummarySchema
    .array()
    .parse(await res.json())
    .filter((p) => p.image_url);
}

export default async function Credits({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const ar = (await searchParams).lang === "ar";
  const lang = ar ? "ar" : "en";
  const photos = await publishedPhotos(lang);
  return (
    <main dir={ar ? "rtl" : "ltr"} lang={lang} className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <header className="flex items-center justify-between border-b border-gold pb-4 text-bronze-ink">
        <span className="type-h2">{ar ? "شذى" : "Shada"}</span>
        <a
          className="underline underline-offset-4"
          href={ar ? "?lang=en" : "?lang=ar"}
          lang={ar ? "en" : "ar"}
        >
          {ar ? "English" : "العربية"}
        </a>
      </header>
      <h1 className="mt-8 type-h1">{ar ? "مصادر الصور" : "Photo credits"}</h1>
      <p className="mt-3 max-w-2xl text-ink-muted">
        {ar
          ? "صور المنتجات التجريبية توضيحية. اقتُصّت الصور وحُوّلت إلى WebP. تحتفظ كل نسخة معدّلة بترخيص الصورة الأصلية."
          : "Sample photos illustrate product categories. We cropped and converted the images to WebP. Each edited version retains the original license linked below."}
      </p>
      <ul className="mt-6 grid gap-x-5 md:grid-cols-2">
        {photos.map((p) => (
          <li
            key={p.id}
            className="grid grid-cols-[5.5rem_1fr] gap-2 border-t border-line py-3 sm:grid-cols-[7rem_1fr] sm:gap-4"
          >
            <ProductImage src={p.image_url ?? undefined} alt={p.name} />
            <div className="min-w-0 self-center">
              {p.is_sample && (
                <span className="type-label text-bronze-ink">
                  {translate(lang, "photo.illustrative")}
                </span>
              )}
              <h2 className="type-h2">{p.name}</h2>
              <PhotoByline credit={p} maker={p.maker_name ?? ""} lang={lang} linked />
            </div>
          </li>
        ))}
      </ul>
      {!photos.length && <p>{ar ? "لا توجد صور منشورة بعد." : "No published photos yet."}</p>}
    </main>
  );
}
