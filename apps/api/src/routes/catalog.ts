import {
  photoCreditSchema,
  idParamsSchema,
  stallSummary,
  catalogIndexQuerySchema,
  catalogWithSummarySchema,
  langQuerySchema,
  productSearchQuerySchema,
  shorten,
  type CatalogIndexItem,
  type ProductDetail,
  type ProductSummary,
} from "@shada/shared";

import { Router } from "express";
import type { Db } from "../db/client.js";
import {
  getApprovedProduct,
  getMaker,
  listApprovedFaq,
  listApprovedProducts,
} from "../db/repositories/index.js";
import { notFound } from "../http/errors.js";

export function catalogRouter(db: Db): Router {
  const router = Router();

  router.get("/catalog/index", async (req, res) => {
    const { lang, summary } = catalogIndexQuerySchema.parse(req.query);
    const products = await listApprovedProducts(db, lang);
    const index: CatalogIndexItem[] = products.map((p) => ({
      id: p.id,
      name: p.name,
      featured: p.featured,
      featured_note: p.featured_note,
      maker_name: p.maker_name,
      category: p.category,
      strength: p.strength,
      occasions: p.occasions,
      price_aed: p.price_aed,
      maker_id: p.maker_id,
    }));
    res.json(
      summary === "true"
        ? catalogWithSummarySchema.parse({ items: index, summary: stallSummary(products) })
        : index,
    );
  });

  router.get("/products", async (req, res) => {
    const query = productSearchQuerySchema.parse(req.query);
    const products = await listApprovedProducts(db, query.lang, {
      ...(query.q !== undefined && { q: query.q }),
      ...(query.category !== undefined && { category: query.category }),
      ...(query.strength !== undefined && { strength: query.strength }),
      ...(query.occasion !== undefined && { occasion: query.occasion }),
      ...(query.max_price !== undefined && { maxPriceAed: query.max_price }),
    });
    const summaries: ProductSummary[] = products.map((p) => ({
      id: p.id,
      name: p.name,
      featured: p.featured,
      featured_note: p.featured_note,
      maker_name: p.maker_name,
      maker_story: p.maker_story,
      size_label: p.size_label,
      how_to_use: p.how_to_use,
      short_description: shorten(p.description),
      description: p.description,
      story: p.story,
      category: p.category,
      strength: p.strength,
      occasions: p.occasions,
      price_aed: p.price_aed,
      in_stock: p.in_stock,
      image_url: p.image_url,
      ...photoCreditSchema.parse(p),
      maker_id: p.maker_id,
      is_sample: p.is_sample,
    }));
    res.json(summaries);
  });

  router.get("/products/:id", async (req, res) => {
    const params = idParamsSchema.safeParse(req.params);
    if (!params.success) throw notFound("Product not found");
    const { lang } = langQuerySchema.parse(req.query);

    const product = await getApprovedProduct(db, params.data.id, lang);
    if (!product) throw notFound("Product not found");

    const [faq, maker] = await Promise.all([
      listApprovedFaq(db, product.id, lang),
      getMaker(db, product.maker_id, lang),
    ]);
    if (!maker) throw notFound("Product not found");

    const detail: ProductDetail = {
      ...product,
      faq,
      maker: {
        id: maker.id,
        display_name: maker.display_name,
        stall_label: maker.stall_label,
        is_sample: maker.is_sample,
      },
    };
    res.json(detail);
  });

  return router;
}
