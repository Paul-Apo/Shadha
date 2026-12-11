import type { PublicContact, RecapResponse } from "@shada/shared";
import type { Locale } from "@/lib/locale";

/** The headline's product: the first one ordered, else the first one looked at. */
export function headlineProduct(recap: RecapResponse): string | null {
  const ordered = recap.products.find((p) => p.orderedQuantity > 0);
  return (ordered ?? recap.products[0])?.name ?? null;
}

/** The visit date (YYYY-MM-DD, already in UAE time) as a newspaper issue date. */
export function issueDate(date: string, lang: Locale): string {
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-AE" : "en-GB", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** The first sentence or so of a story, cut on a word boundary. */
export function excerpt(text: string, max = 160): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trimEnd()}…`;
}

/** A link for a consented contact, where one makes sense; plain text otherwise. */
export function contactHref(contact: PublicContact): string | null {
  const v = contact.value.trim();
  switch (contact.channel) {
    case "phone":
      return /^\+?[\d\s-]{6,}$/.test(v) ? `tel:${v.replace(/[\s-]/g, "")}` : null;
    case "website":
      return /^https:\/\//.test(v) ? v : null;
    case "instagram": {
      const handle = v.replace(/^@/, "");
      return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? `https://www.instagram.com/${handle}/` : null;
    }
    default:
      return null;
  }
}
