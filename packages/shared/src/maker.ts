import { z } from "zod";
import { id, timestamp } from "./common.js";

export const makerSchema = z.object({
  id,
  slug: z.string().min(1),
  display_name_en: z.string().min(1),
  display_name_ar: z.string().min(1),
  bio_en: z.string(),
  bio_ar: z.string(),
  story_en: z.string(),
  story_ar: z.string(),
  stall_label: z.string(),
  recap_photo: z.boolean().optional(),
  photo_url: z.url().nullable().default(null),
  is_sample: z.boolean().default(false),
});
export type Maker = z.infer<typeof makerSchema>;

export const CONTACT_CHANNELS = [
  "whatsapp",
  "instagram",
  "phone",
  "website",
  "pickup_note",
] as const;
export const contactChannelSchema = z.enum(CONTACT_CHANNELS);
export type ContactChannel = z.infer<typeof contactChannelSchema>;

/**
 * One contact channel for a maker. Every channel is hidden until the maker
 * switches it on for a place (screen or recap) and has given consent.
 */
export const makerContactSchema = z.object({
  id,
  maker_id: id,
  channel: contactChannelSchema,
  value: z.string().min(1),
  label: z.string(),
  show_on_screen: z.boolean().default(false),
  show_on_recap: z.boolean().default(false),
  consent_at: timestamp.nullable().default(null),
});
export type MakerContact = z.infer<typeof makerContactSchema>;

export type ContactPlace = "screen" | "recap";

/** Returns only the contacts the maker has consented to show in this place. */
export function publicMakerContacts(
  contacts: readonly MakerContact[],
  where: ContactPlace,
): MakerContact[] {
  return contacts.filter((contact) => {
    const shownHere = where === "screen" ? contact.show_on_screen : contact.show_on_recap;
    return shownHere && contact.consent_at !== null;
  });
}
