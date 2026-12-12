import { clientVoiceTools, serverVoiceTools, shorten, type Language } from "@shada/shared";
import { z } from "zod";
import type { Db } from "../db/client.js";
import {
  getApprovedProduct,
  getMaker,
  getPublicContacts,
  listApprovedFaq,
  listApprovedProducts,
} from "../db/repositories/index.js";
import { HttpError } from "../http/errors.js";

const descriptions = {
  search_products:
    "Search approved products by text, category, strength, occasion or maximum AED price.",
  get_product: "Get approved product details, price, usage, story and FAQ by catalog ID.",
  get_maker:
    "Get a maker's approved profile and contacts consented for the kiosk screen by maker ID.",
  add_to_basket:
    "Add an approved product to this visit's basket only on the visitor's explicit request.",
  remove_from_basket:
    "Remove a product from this visit's basket only on the visitor's explicit request.",
  show: "Show the product grid, a product, a maker, or the basket on screen.",
  express: "Set the camel's expression briefly.",
  checkout:
    "Hand off the current basket to the counter only when the visitor explicitly requests checkout.",
};

const schemas = { ...serverVoiceTools, ...clientVoiceTools };
export const voiceTools = Object.entries(schemas).map(([key, schema]) => {
  const name = key as keyof typeof schemas;
  // The model writes the arguments, so describe the input side of each schema.
  const { $schema: _draft, ...parameters } = z.toJSONSchema(schema, { io: "input" });
  return {
    type: "function" as const,
    name,
    description: `${descriptions[name]} Product and maker facts come only from tool results.`,
    parameters: { type: "object", ...parameters },
  };
});

export function isServerTool(name: string): name is keyof typeof serverVoiceTools {
  return Object.hasOwn(serverVoiceTools, name);
}
export function isClientTool(name: string): name is keyof typeof clientVoiceTools {
  return Object.hasOwn(clientVoiceTools, name);
}

export async function runServerTool(db: Db, language: Language, name: string, args: unknown) {
  switch (name) {
    case "search_products": {
      const { query, filters } = serverVoiceTools.search_products.parse(args);
      const products = await listApprovedProducts(db, language, {
        ...(query && { q: query }),
        ...(filters?.category && { category: filters.category }),
        ...(filters?.strength && { strength: filters.strength }),
        ...(filters?.occasion && { occasion: filters.occasion }),
        ...(filters?.max_price !== undefined && { maxPriceAed: filters.max_price }),
      });
      return products.map(
        ({
          id,
          name,
          category,
          strength,
          occasions,
          maker_id,
          price_aed,
          in_stock,
          description,
        }) => ({
          id,
          name,
          category,
          strength,
          occasions,
          maker_id,
          price_aed,
          in_stock,
          summary: shorten(description),
        }),
      );
    }
    case "get_product": {
      const { id } = serverVoiceTools.get_product.parse(args);
      const product = await getApprovedProduct(db, id, language);
      if (!product)
        return { error: "Unknown product ID. Search the catalog for an approved product." };
      const { image_url: _image, is_sample: _sample, ...approved } = product;
      return { ...approved, faq: await listApprovedFaq(db, id, language) };
    }
    case "get_maker": {
      const { id } = serverVoiceTools.get_maker.parse(args);
      const maker = await getMaker(db, id, language);
      if (!maker) return { error: "Unknown maker ID. Find a maker through an approved product." };
      const { display_names, display_name, bio, story, stall_label } = maker;
      return {
        id,
        display_names,
        display_name,
        bio,
        story,
        stall_label,
        contacts: await getPublicContacts(db, id, "screen"),
      };
    }
    default:
      throw new HttpError(400, "unknown_tool", "Unknown server tool");
  }
}
