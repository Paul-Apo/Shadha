import { localise, makerSchema, type Language, type PublicMaker } from "@shada/shared";
import type { Db } from "../client.js";
import { assertNoError, parseRow } from "../parse.js";

const TABLE = "makers";

/** A maker's public profile, localised, or null if there's no such maker. */
export async function getMaker(db: Db, id: string, lang: Language): Promise<PublicMaker | null> {
  const { data, error } = await db.from(TABLE).select("*").eq("id", id).maybeSingle();
  assertNoError(TABLE, error);
  if (data === null) return null;
  const maker = parseRow(TABLE, makerSchema, data);
  return {
    id: maker.id,
    slug: maker.slug,
    display_name: localise(maker.display_name_en, maker.display_name_ar, lang),
    display_names: { en: maker.display_name_en, ar: maker.display_name_ar },
    bio: localise(maker.bio_en, maker.bio_ar, lang),
    story: localise(maker.story_en, maker.story_ar, lang),
    stall_label: maker.stall_label,
    photo_url: maker.photo_url,
    is_sample: maker.is_sample,
  };
}
