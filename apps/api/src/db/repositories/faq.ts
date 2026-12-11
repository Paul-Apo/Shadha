import { localise, productFaqSchema, type Language, type PublicFaq } from "@shada/shared";
import type { Db } from "../client.js";
import { assertNoError, parseRows } from "../parse.js";

const TABLE = "product_faq";

/** A product's approved FAQ answers, localised. Unapproved answers are never returned. */
export async function listApprovedFaq(
  db: Db,
  productId: string,
  lang: Language,
): Promise<PublicFaq[]> {
  const { data, error } = await db
    .from(TABLE)
    .select("*")
    .eq("product_id", productId)
    .not("approved_at", "is", null)
    .order("created_at");
  assertNoError(TABLE, error);
  return parseRows(TABLE, productFaqSchema, data)
    .filter((faq) => faq.approved_at !== null)
    .map((faq) => ({
      id: faq.id,
      product_id: faq.product_id,
      question: localise(faq.question_en, faq.question_ar, lang),
      answer: localise(faq.answer_en, faq.answer_ar, lang),
    }));
}
