const WHATSAPP_HOST = "wa.me";

/**
 * A wa.me link for a phone number, with a prefilled message, or null if the
 * number isn't a plausible international number (8–15 digits, no leading 0).
 * The host is fixed, so this can never point anywhere but WhatsApp.
 */
export function whatsappLink(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  const link = `https://${WHATSAPP_HOST}/${digits}?text=${encodeURIComponent(message)}`;
  const parsed = new URL(link);
  return parsed.protocol === "https:" && parsed.host === WHATSAPP_HOST ? link : null;
}
