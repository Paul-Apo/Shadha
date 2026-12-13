import {
  photoCreditSchema,
  localise,
  makerSchema,
  productSchema,
  type Language,
  type Product,
  type ProductCategory,
  type PublicProduct,
  type Strength,
} from "@shada/shared";
import type { Db } from "../client.js";
import { assertNoError, parseRow, parseRows } from "../parse.js";

const TABLE = "products";

export interface ProductFilters {
  makerId?: string;
  category?: ProductCategory;
  strength?: Strength;
  occasion?: string;
  maxPriceAed?: number;
  inStockOnly?: boolean;
  /** Text to look for in the name and description, in either language. */
  q?: string;
  /** Only these products. */
  ids?: readonly string[];
}

type ApprovedProduct = Product & { approved_at: string };

function isApproved(product: Product): product is ApprovedProduct {
  return product.approved_at !== null;
}

/**
 * Case-insensitive match on the name and description in both languages.
 * Done here rather than in the query, so visitor text never reaches the
 * database's filter syntax. The catalog is small enough for this.
 */
function matchesText(product: Product, q: string): boolean {
  const needle = q.toLocaleLowerCase();
  return [product.name_en, product.name_ar, product.description_en, product.description_ar].some(
    (field) => field.toLocaleLowerCase().includes(needle),
  );
}

export function toPublicProduct(product: ApprovedProduct, lang: Language): PublicProduct {
  return {
    id: product.id,
    maker_id: product.maker_id,
    name: localise(product.name_en, product.name_ar, lang),
    names: { en: product.name_en, ar: product.name_ar },
    category: product.category,
    description: localise(product.description_en, product.description_ar, lang),
    how_to_use: localise(product.how_to_use_en, product.how_to_use_ar, lang),
    story: localise(product.story_en, product.story_ar, lang),
    scent_notes: product.scent_notes,
    strength: product.strength,
    occasions: product.occasions,
    price_aed: product.price_aed,
    featured: product.featured ?? false,
    featured_note: product.featured
      ? localise(product.featured_note_en ?? "", product.featured_note_ar ?? "", lang) || null
      : null,
    size_label: product.size_label,
    in_stock: product.in_stock,
    image_url: product.image_url,
    ...photoCreditSchema.parse(product),
    is_sample: product.is_sample,
  };
}

/** Approved products matching the filters, localised. Unapproved products are never returned. */
export async function listApprovedProducts(
  db: Db,
  lang: Language,
  filters: ProductFilters = {},
): Promise<PublicProduct[]> {
  let query = db
    .from(TABLE)
    .select("*, makers(display_name_en,display_name_ar,story_en,story_ar)")
    .not("approved_at", "is", null)
    .order("name_en");
  if (filters.makerId) query = query.eq("maker_id", filters.makerId);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.strength) query = query.eq("strength", filters.strength);
  if (filters.occasion) query = query.contains("occasions", [filters.occasion]);
  if (filters.maxPriceAed !== undefined) query = query.lte("price_aed", filters.maxPriceAed);
  if (filters.inStockOnly) query = query.eq("in_stock", true);
  if (filters.ids) {
    if (filters.ids.length === 0) return [];
    query = query.in("id", [...filters.ids]);
  }

  const { data, error } = await query;
  assertNoError(TABLE, error);
  const q = filters.q?.trim();
  const rows = parseRows(
    TABLE,
    productSchema.extend({
      makers: makerSchema
        .pick({ display_name_en: true, display_name_ar: true, story_en: true, story_ar: true })
        .optional(),
    }),
    data,
  );
  return rows
    .filter((p): p is typeof p & ApprovedProduct => isApproved(p))
    .filter((product) => !q || matchesText(product, q))
    .map((product) => ({
      ...toPublicProduct(product, lang),
      ...(product.makers && {
        maker_story: localise(product.makers.story_en, product.makers.story_ar, lang),
        maker_name: localise(product.makers.display_name_en, product.makers.display_name_ar, lang),
      }),
    }));
}

/** One approved product, localised, or null if it doesn't exist or isn't approved. */
export async function getApprovedProduct(
  db: Db,
  id: string,
  lang: Language,
): Promise<PublicProduct | null> {
  const { data, error } = await db
    .from(TABLE)
    .select("*")
    .eq("id", id)
    .not("approved_at", "is", null)
    .maybeSingle();
  assertNoError(TABLE, error);
  if (data === null) return null;
  const product = parseRow(TABLE, productSchema, data);
  return isApproved(product) ? toPublicProduct(product, lang) : null;
}
