import {
  PRODUCT_CATEGORIES,
  STRENGTHS,
  productCategorySchema,
  strengthSchema,
  type Product,
} from "@shada/shared";
import type { Send } from "./Admin";
import { Bilingual, Photo, Tags } from "./Fields";
export function ProductForm({
  product: p,
  change,
  submit,
  send,
  adding = false,
}: {
  product: Product;
  change: (patch: Partial<Product>) => void;
  submit: () => void;
  send: Send;
  /** A new product: required fields are marked, and featuring comes later, after approval. */
  adding?: boolean;
}) {
  const optional = adding ? " (optional)" : "";
  const required = adding ? " *" : "";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Bilingual
        short
        title="Product name"
        marked={adding}
        en={p.name_en}
        ar={p.name_ar}
        change={(name_en, name_ar) => change({ name_en, name_ar })}
      />
      <div className="studio-pair">
        <label>
          Price (AED){required}
          <input
            type="number"
            required
            min="0"
            step=".01"
            defaultValue={adding ? undefined : p.price_aed}
            onChange={(e) => change({ price_aed: Number(e.target.value) })}
          />
        </label>
        <label>
          Size{optional}
          <input
            placeholder={adding ? "e.g. 12 ml" : undefined}
            value={p.size_label}
            onChange={(e) => change({ size_label: e.target.value })}
          />
        </label>
        <label>
          Category{required}
          <select
            value={p.category}
            onChange={(e) => change({ category: productCategorySchema.parse(e.target.value) })}
          >
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Strength{optional}
          <select
            value={p.strength ?? ""}
            onChange={(e) =>
              change({ strength: e.target.value ? strengthSchema.parse(e.target.value) : null })
            }
          >
            <option value="">None</option>
            {STRENGTHS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="studio-check">
        <input
          type="checkbox"
          checked={p.in_stock}
          onChange={(e) => change({ in_stock: e.target.checked })}
        />
        In stock
      </label>
      <Tags
        title={"Occasions" + optional}
        items={p.occasions}
        set={(occasions) => change({ occasions })}
      />
      <Tags
        title={"Scent notes" + optional}
        items={p.scent_notes}
        set={(scent_notes) => change({ scent_notes })}
      />
      <Bilingual
        title="Description"
        need={adding ? "en" : "none"}
        marked={adding}
        en={p.description_en}
        ar={p.description_ar}
        change={(description_en, description_ar) => change({ description_en, description_ar })}
      />
      <Bilingual
        title="How to use"
        marked={adding}
        en={p.how_to_use_en}
        ar={p.how_to_use_ar}
        change={(how_to_use_en, how_to_use_ar) => change({ how_to_use_en, how_to_use_ar })}
      />
      <p>
        Give the camel a moment to tell. What inspired this scent? Describe one memory and the note
        that brings it back, in your own words.
      </p>
      <Bilingual
        title="Product story"
        need={adding ? "en" : "none"}
        marked={adding}
        en={p.story_en}
        ar={p.story_ar}
        change={(story_en, story_ar) => change({ story_en, story_ar })}
      />
      <Photo
        send={send}
        maker={p.maker_id}
        url={p.image_url}
        set={(image_url) =>
          change({
            image_url,
            image_credit_author: null,
            image_credit_source: null,
            image_credit_url: null,
            image_license: null,
          })
        }
      />
      {!adding && (
        <>
          <label>
            <input
              type="checkbox"
              checked={p.featured ?? false}
              onChange={(e) => change({ featured: e.target.checked })}
            />{" "}
            Feature on the kiosk
          </label>
          <div className="studio-pair">
            {(["en", "ar"] as const).map((lang) => (
              <label key={lang}>
                Featured note · {lang.toUpperCase()}
                <input
                  lang={lang}
                  dir={lang === "ar" ? "rtl" : "ltr"}
                  maxLength={140}
                  value={p[`featured_note_${lang}`] ?? ""}
                  onChange={(e) => change({ [`featured_note_${lang}`]: e.target.value || null })}
                />
              </label>
            ))}
          </div>
        </>
      )}
      <button>{adding ? "Add product" : "Save product"}</button>
    </form>
  );
}
