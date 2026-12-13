import { publicMakerContacts, type Maker, type MakerContact, type Product } from "@shada/shared";
import { useState } from "react";
import { ProductImage } from "@shada/ui";
import { PhotoByline } from "@/components/PhotoByline";
import { translate } from "@/i18n";
import Image from "next/image";
export function Preview({
  maker,
  product,
  contacts,
}: {
  maker: Maker;
  product?: Product | undefined;
  contacts: MakerContact[];
}) {
  const [lang, setLang] = useState<"en" | "ar">("en");
  const ar = lang === "ar";
  const recap = publicMakerContacts(contacts, "recap");
  return (
    <aside className="studio-preview">
      <div className="studio-line">
        <small>Live preview</small>
        <button type="button" onClick={() => setLang(ar ? "en" : "ar")}>
          {ar ? "English" : "العربية"}
        </button>
      </div>
      <div lang={lang} dir={ar ? "rtl" : "ltr"}>
        {product && (
          <article className="studio-cut">
            <ProductImage
              src={product.image_url ?? undefined}
              alt={ar ? product.name_ar : product.name_en}
              badge={
                product.is_sample && product.image_url
                  ? translate(lang, "photo.illustrative")
                  : undefined
              }
            />
            {product.image_url && (
              <PhotoByline
                credit={product}
                maker={ar ? maker.display_name_ar : maker.display_name_en}
                lang={lang}
                linked
              />
            )}
            <h3>{ar ? product.name_ar : product.name_en}</h3>
            <b>
              {product.price_aed} {ar ? "درهم" : "AED"}
            </b>
            <p>
              {product.in_stock
                ? ar
                  ? "أضف إلى السلة"
                  : "Add to basket"
                : ar
                  ? "غير متوفر"
                  : "Out of stock"}
            </p>
          </article>
        )}
        <small>{ar ? "بطاقة الصانع" : "Recap maker card"}</small>
        <article className="studio-card">
          {maker.photo_url && (
            <Image alt="" src={maker.photo_url} width={68} height={68} unoptimized />
          )}
          <h3>{ar ? maker.display_name_ar : maker.display_name_en}</h3>
          <p>{ar ? maker.story_ar : maker.story_en}</p>
          {recap.map((c) => (
            <p key={c.id}>
              <b>{c.label || c.channel}</b> <bdi>{c.value}</bdi>
            </p>
          ))}
          {recap.some((c) => c.channel === "whatsapp") && (
            <b>{ar ? "اطلب مرة أخرى" : "Order again"}</b>
          )}
        </article>
      </div>
    </aside>
  );
}
