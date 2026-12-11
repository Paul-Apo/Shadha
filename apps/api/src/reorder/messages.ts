import type { Language } from "@shada/shared";

/**
 * The ready-made WhatsApp message a visitor sends when they tap "Order again".
 * `{product}` is replaced with the product's name.
 */
export const REORDER_MESSAGES: Record<Language, { withProduct: string; generic: string }> = {
  en: {
    withProduct:
      "Salam! I bought {product} at Al Dhafra Festival through Shada and would like to reorder.",
    generic: "Salam! I found you at Al Dhafra Festival through Shada and would like to order.",
  },
  ar: {
    withProduct: "السلام عليكم! اشتريت {product} من مهرجان الظفرة عبر شذى وأرغب في طلبه مرة أخرى.",
    generic: "السلام عليكم! تعرّفت عليكم في مهرجان الظفرة عبر شذى وأرغب في الطلب.",
  },
};

export function reorderMessage(lang: Language, productName?: string): string {
  const templates = REORDER_MESSAGES[lang];
  const name = productName?.trim();
  return name ? templates.withProduct.replace("{product}", name) : templates.generic;
}
